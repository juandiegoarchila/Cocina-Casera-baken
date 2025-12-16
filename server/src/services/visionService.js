const vision = require('@google-cloud/vision');
const axios = require('axios');
const { WHATSAPP_TOKEN } = require('../config/env');

// Initialize Google Cloud Vision Client
// Assumes GOOGLE_APPLICATION_CREDENTIALS env var is set to the path of the JSON key file
const client = new vision.ImageAnnotatorClient();

/**
 * Extracts structured data from raw OCR text using Regex.
 * This implements the logic defined in README.md
 * @param {string} text - The raw text found in the image
 * @returns {object} - { bank, amount, date }
 */
const extractDataFromText = (text) => {
    const normalizedText = text.toLowerCase();
    let detectedBank = 'Desconocido';
    let detectedAmount = 0;
    let detectedDate = null;

    // --- 1. Bank Detection Logic ---
    if (normalizedText.includes('nequi')) {
        detectedBank = 'Nequi';
    } else if (normalizedText.includes('daviplata') || normalizedText.includes('davivienda')) {
        detectedBank = 'Daviplata';
    } else if (normalizedText.includes('bancolombia')) {
        detectedBank = 'Bancolombia';
    } else if (normalizedText.includes('banco de bogota') || normalizedText.includes('bogota') || normalizedText.includes('bogotá')) {
        detectedBank = 'Banco de Bogotá';
    } else if (normalizedText.includes('bbva')) {
        detectedBank = 'BBVA';
    }

    // --- 2. Amount Detection Logic ---
    // Regex to find amounts like $13.000, 13.000, 13000
    // Matches: $ optionally, digits, dots/commas, digits
    const amountRegex = /\$?\s?(\d{1,3}(?:[.,]\d{3})*)/g;
    const amountMatches = [...text.matchAll(amountRegex)];
    
    // Filter and parse matches to find the most likely total
    // We look for the largest number that looks like a price (e.g. > 1000)
    let maxAmount = 0;
    for (const match of amountMatches) {
        // Remove non-numeric chars except dots/commas if needed, but usually we just want digits
        const cleanString = match[1].replace(/[.,]/g, '');
        const value = parseInt(cleanString, 10);
        if (!isNaN(value) && value > 1000 && value < 1000000) { // Sanity check
             // Heuristic: Usually the total is the largest amount shown, or we match exact expected
             if (value > maxAmount) maxAmount = value;
        }
    }
    detectedAmount = maxAmount;

    // --- 3. Date Detection Logic ---
    // Regex for DD/MM/YYYY or YYYY/MM/DD
    const dateRegex = /(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{2,4})|(\d{4})[\/\-](\d{1,2})[\/\-](\d{1,2})/g;
    const dateMatch = dateRegex.exec(text);
    
    if (dateMatch) {
        // Normalize date to string
        detectedDate = dateMatch[0]; 
    } else {
        // Try text format: "15 de Diciembre"
        const textDateRegex = /(\d{1,2})\s+de\s+([a-zA-Z]+)/i;
        const textMatch = textDateRegex.exec(text);
        if (textMatch) {
            detectedDate = `${textMatch[1]} de ${textMatch[2]}`;
        }
    }

    return {
        bank: detectedBank,
        amount: detectedAmount,
        date: detectedDate || new Date().toLocaleDateString('es-CO') // Fallback to today if not found (for now)
    };
};

const analyzeReceipt = async (imageUrl, expectedTotal) => {
    console.log(`[VisionService] Analyzing image: ${imageUrl}`);
    console.log(`[VisionService] Expected Total: ${expectedTotal}`);

    try {
        // 1. Download Image from WhatsApp (requires Auth)
        // If the URL is from Facebook Graph API, we need the token.
        const response = await axios.get(imageUrl, {
            responseType: 'arraybuffer',
            headers: {
                'Authorization': `Bearer ${WHATSAPP_TOKEN}`
            }
        });

        const imageBuffer = response.data;

        // 2. Send to Google Cloud Vision
        const [result] = await client.textDetection(imageBuffer);
        const detections = result.textAnnotations;

        if (!detections || detections.length === 0) {
            console.log('[VisionService] No text detected in image.');
            return {
                success: false,
                reason: 'no_text_found',
                detectedData: { amount: 0, date: 'N/A', bank: 'Desconocido' }
            };
        }

        // The first annotation is the full text
        const fullText = detections[0].description;
        console.log(`[VisionService] OCR Text Detected (First 100 chars): ${fullText.substring(0, 100).replace(/\n/g, ' ')}...`);

        // 3. Extract Data
        const extractionResult = extractDataFromText(fullText);
        console.log(`[VisionService] Extracted: Bank=${extractionResult.bank}, Amount=${extractionResult.amount}`);

        // 4. Validate
        // Allow a small margin of error or exact match? Exact match is safer for payments.
        // But OCR might read "13.000" as "13000" (handled by regex) or "13,000".
        
        if (extractionResult.amount !== expectedTotal) {
             console.log(`[VisionService] Validation Failed: Expected ${expectedTotal}, Found ${extractionResult.amount}`);
             return {
                success: false,
                reason: 'amount_mismatch',
                detectedData: extractionResult
            };
        }

        return {
            success: true,
            detectedData: extractionResult
        };

    } catch (error) {
        console.error('[VisionService] Error analyzing receipt:', error.message);
        // Fallback to manual review on error
        return {
            success: false,
            reason: 'error_processing',
            detectedData: { amount: 0, date: 'Error', bank: 'Error' }
        };
    }
};

module.exports = {
    analyzeReceipt
};
