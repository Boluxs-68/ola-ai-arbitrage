import React, { useState } from 'react';

export const COMPANY_NAME = 'Boluxs Quantum AI Nig Ltd';
export const COMPANY_PHONES = ['+2347031252994', '+2348024000195', '+2348088825334'];
export const COMPANY_LOGO_SRC = '/assets/aistudio/2480_587113c1.jpg';

interface TigerLogoProps {
  size?: 'xs' | 'sm' | 'md' | 'lg' | 'xl';
  showText?: boolean;
  showTagline?: boolean;
  className?: string;
  onClick?: () => void;
}

export const TigerLogo: React.FC<TigerLogoProps> = ({
  size = 'md',
  showText = false,
  showTagline = false,
  className = '',
  onClick,
}) => {
  const [imageError, setImageError] = useState(false);

  const sizeMap = {
    xs: { badge: 'w-8 h-8', text: 'text-xs', subtext: 'text-[9px]' },
    sm: { badge: 'w-10 h-10', text: 'text-sm', subtext: 'text-[10px]' },
    md: { badge: 'w-14 h-14', text: 'text-base', subtext: 'text-xs' },
    lg: { badge: 'w-20 h-20', text: 'text-xl', subtext: 'text-xs' },
    xl: { badge: 'w-32 h-32', text: 'text-2xl', subtext: 'text-sm' },
  };

  const currentSize = sizeMap[size];

  return (
    <div
      className={`inline-flex items-center gap-3 ${onClick ? 'cursor-pointer group' : ''} ${className}`}
      onClick={onClick}
    >
      {/* Official Company Circular Logo Emblem */}
      <div
        className={`relative flex items-center justify-center shrink-0 rounded-full overflow-hidden border border-[#38bdf8]/60 bg-[#0b1726] shadow-[0_0_16px_rgba(16,185,129,0.28)] ${currentSize.badge}`}
      >
        {!imageError ? (
          <img
            src={COMPANY_LOGO_SRC}
            alt="Boluxs Quantum AI Nig Ltd Logo - Virtual But Real"
            onError={() => setImageError(true)}
            className="w-full h-full object-cover rounded-full group-hover:scale-105 transition-transform duration-300"
          />
        ) : (
          <div className="w-full h-full flex items-center justify-center bg-[#0b1726] text-[#34d399] font-mono font-bold text-xs">
            BQ
          </div>
        )}
      </div>

      {/* Optional Brand Text */}
      {(showText || showTagline) && (
        <div className="flex flex-col text-left">
          {showText && (
            <div className={`font-bold font-mono tracking-tight text-[#0c2340] flex items-center gap-1.5 ${currentSize.text}`}>
              <span>{COMPANY_NAME}</span>
              <span className="text-[9px] bg-[#e0effd] text-[#0284c7] border border-[#b9dcfb] px-1 py-0.2 rounded font-mono font-bold">
                FLASH ARBITRAGE
              </span>
            </div>
          )}
          {showTagline && (
            <span className={`font-mono text-[#b45309] font-bold tracking-wider uppercase ${currentSize.subtext}`}>
              Virtual But Real
            </span>
          )}
        </div>
      )}
    </div>
  );
};
