import React, { useState } from 'react';

const Gatekeeper = () => {
  const [isHovered, setIsHovered] = useState(false);
  const [showInfo, setShowInfo] = useState(false);
  const botNumber = '15551793377'; // Should be env var but hardcoded for now as per other files
  
  // Simplified message to just "Hola" as requested by the flow
  const message = `Hola`;
  
  const handleClick = () => {
    // Use api.whatsapp.com for better compatibility with pre-filled text
    const url = `https://api.whatsapp.com/send?phone=${botNumber}&text=${encodeURIComponent(message)}`;
    
    // Open in new tab
    window.open(url, '_blank');
  };

  return (
    <div style={{
      display: 'flex',
      flexDirection: 'column',
      alignItems: 'center',
      justifyContent: 'center',
      minHeight: '100vh',
      width: '100%',
      padding: '20px',
      textAlign: 'center',
      backgroundColor: '#ffffff',
      fontFamily: '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif',
      color: '#1f2937',
      boxSizing: 'border-box',
      overflow: 'hidden' // Prevent scrollbars on small screens if content fits
    }}>
      <div style={{ 
        marginBottom: '40px',
        position: 'relative',
        display: 'inline-block',
        transform: 'scale(1.1)' // Slightly larger icon
      }}>
        {/* Chat Bubble Icon */}
        <svg width="100" height="100" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg" style={{ filter: 'drop-shadow(0 4px 6px rgba(0,0,0,0.05))' }}>
          <path d="M20 2H4C2.9 2 2 2.9 2 4V22L6 18H20C21.1 18 22 17.1 22 16V4C22 2.9 21.1 2 20 2Z" 
            stroke="#1f2937" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" fill="#ffffff"/>
          <path d="M8 9H16" stroke="#1f2937" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/>
          <path d="M8 13H12" stroke="#1f2937" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/>
        </svg>
        
        {/* Warning Badge */}
        <div style={{
          position: 'absolute',
          bottom: '8px',
          right: '-8px',
          backgroundColor: '#f59e0b', // Slightly darker amber for better contrast
          borderRadius: '50%',
          width: '38px',
          height: '38px',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          border: '4px solid #ffffff',
          boxShadow: '0 4px 6px rgba(0,0,0,0.1)'
        }}>
          <span style={{ color: 'white', fontWeight: '800', fontSize: '22px', fontFamily: 'Arial, sans-serif' }}>!</span>
        </div>
      </div>

      <h1 style={{ 
        color: '#111827', 
        marginBottom: '16px', 
        fontSize: '2rem', // Larger title
        fontWeight: '800',
        letterSpacing: '-0.03em',
        lineHeight: '1.2'
      }}>
        ¡Asistente expirado!
      </h1>

      <p style={{ 
        fontSize: '1.15rem', 
        marginBottom: '32px', 
        color: '#4b5563', 
        maxWidth: '340px', 
        lineHeight: '1.6',
        fontWeight: '400'
      }}>
        Para continuar, envía <strong style={{ color: '#1f2937', fontWeight: '600' }}>'Hola'</strong> para realizar un nuevo pedido.
      </p>

      <button 
        onClick={handleClick}
        onMouseEnter={() => setIsHovered(true)}
        onMouseLeave={() => setIsHovered(false)}
        style={{
          background: 'linear-gradient(135deg, #25D366 0%, #128C7E 100%)', // WhatsApp Gradient
          color: 'white',
          padding: '18px 36px',
          borderRadius: '16px', // More rounded
          border: 'none',
          fontSize: '1.125rem',
          fontWeight: '700',
          cursor: 'pointer',
          boxShadow: isHovered 
            ? '0 20px 25px -5px rgba(37, 211, 102, 0.4), 0 10px 10px -5px rgba(37, 211, 102, 0.2)' 
            : '0 10px 15px -3px rgba(37, 211, 102, 0.3), 0 4px 6px -2px rgba(37, 211, 102, 0.1)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          gap: '12px',
          transition: 'all 0.3s cubic-bezier(0.4, 0, 0.2, 1)', // Smoother transition
          width: '100%',
          maxWidth: '340px',
          transform: isHovered ? 'translateY(-4px)' : 'translateY(0)',
          WebkitAppearance: 'none', // iOS fix
          touchAction: 'manipulation', // Better touch response
          outline: 'none',
          marginBottom: '24px'
        }}
      >
        <span>Enviar 'Hola' al Asistente</span>
        <svg width="24" height="24" viewBox="0 0 24 24" fill="currentColor" style={{ filter: 'drop-shadow(0 2px 2px rgba(0,0,0,0.1))' }}>
            <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413z"/>
        </svg>
      </button>

      {/* Info Section */}
      <div style={{ maxWidth: '340px', width: '100%' }}>
        <button
          onClick={() => setShowInfo(!showInfo)}
          style={{
            background: 'none',
            border: 'none',
            color: '#6b7280',
            fontSize: '0.9rem',
            cursor: 'pointer',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            gap: '6px',
            margin: '0 auto',
            padding: '8px',
            opacity: 0.8,
            transition: 'opacity 0.2s'
          }}
          onMouseEnter={(e) => e.currentTarget.style.opacity = '1'}
          onMouseLeave={(e) => e.currentTarget.style.opacity = '0.8'}
        >
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <circle cx="12" cy="12" r="10"></circle>
            <line x1="12" y1="16" x2="12" y2="12"></line>
            <line x1="12" y1="8" x2="12.01" y2="8"></line>
          </svg>
          <span>¿Por qué veo esto?</span>
        </button>
        
        {showInfo && (
          <div style={{
            marginTop: '12px',
            padding: '12px',
            backgroundColor: '#f3f4f6',
            borderRadius: '8px',
            fontSize: '0.85rem',
            color: '#4b5563',
            lineHeight: '1.5',
            textAlign: 'left',
            animation: 'fadeIn 0.3s ease-in-out'
          }}>
            <style>
              {`@keyframes fadeIn { from { opacity: 0; transform: translateY(-5px); } to { opacity: 1; transform: translateY(0); } }`}
            </style>
            <p style={{ margin: 0 }}>
              Por políticas de seguridad de WhatsApp, las sesiones de chat expiran automáticamente después de 24 horas. 
              Renovar la sesión es necesario para que el asistente pueda recibir los datos de tu pedido y enviarte la confirmación. Sin esto, el bot no tiene permiso para procesar tu solicitud ni recuperar tu información.
            </p>
          </div>
        )}
      </div>
    </div>
  );
};

export default Gatekeeper;
