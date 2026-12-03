import { useApp } from '../contexts/AppContext';
import { isSafeMediaUrl } from '../utils/urlSafety';

export function BrandMark({ light = false }: { light?: boolean }) {
  const { settings } = useApp();

  if (isSafeMediaUrl(settings.logoDataUrl)) {
    return (
      <span className="inline-flex items-center gap-2.5 whitespace-nowrap shrink-0">
        <img
          src={settings.logoDataUrl}
          alt="Logo BEN-MAT SERVICES"
          referrerPolicy="no-referrer"
          className="h-8 w-8 object-contain rounded"
        />
        <span
          className={`font-display text-lg font-bold tracking-tight whitespace-nowrap shrink-0 ${
            light ? 'text-white' : 'text-[#0B1D3A]'
          }`}
        >
          BEN-MAT SERVICES
        </span>
      </span>
    );
  }

  return (
    <span className="inline-flex items-center gap-2.5 whitespace-nowrap shrink-0">
      <svg
        width="32"
        height="32"
        viewBox="0 0 36 36"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
        className="shrink-0"
      >
        <rect
          x="1.5"
          y="1.5"
          width="33"
          height="33"
          rx="7"
          fill={light ? '#142B52' : '#0B1D3A'}
          stroke="#C9A24D"
          strokeWidth="1.5"
        />
        <path
          d="M10 25V11H16.2C18.7 11 20.2 12.2 20.2 14.3C20.2 15.8 19.3 16.9 18 17.4C19.8 17.9 20.9 19.3 20.9 21.1C20.9 23.5 19.1 25 16.3 25H10ZM13 16.5H15.8C16.9 16.5 17.5 15.9 17.5 14.9C17.5 13.9 16.9 13.4 15.8 13.4H13V16.5ZM13 22.6H16.1C17.4 22.6 18.1 21.9 18.1 20.8C18.1 19.7 17.4 19 16.1 19H13V22.6Z"
          fill="#FFFFFF"
        />
        <path d="M23 25V11H26V25H23Z" fill="#C9A24D" />
      </svg>
      <span
        className={`font-display text-lg font-bold tracking-tight whitespace-nowrap shrink-0 ${
          light ? 'text-white' : 'text-[#0B1D3A]'
        }`}
      >
        BEN-MAT SERVICES
      </span>
    </span>
  );
}
