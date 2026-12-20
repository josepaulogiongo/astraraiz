import type { SVGProps } from 'react';
import type { PlanetId, WorldEventKind } from '../../core';
import type { GuardianId } from '../../data/guardians';

type IconProps = SVGProps<SVGSVGElement> & {
  size?: number;
};

function baseProps(size = 16, className?: string): SVGProps<SVGSVGElement> {
  return {
    width: size,
    height: size,
    viewBox: '0 0 24 24',
    fill: 'none',
    stroke: 'currentColor',
    strokeWidth: 2,
    strokeLinecap: 'round',
    strokeLinejoin: 'round',
    'aria-hidden': true,
    className,
  };
}

/** Sunburst / Lumen gold icon */
export function LumenIcon({ size = 16, className, ...rest }: IconProps) {
  return (
    <svg {...baseProps(size, className)} {...rest}>
      <circle cx="12" cy="12" r="4.2" fill="currentColor" fillOpacity="0.22" />
      <path d="M12 2.5v2.6M12 18.9v2.6M4.9 4.9l1.9 1.9M17.2 17.2l1.9 1.9M2.5 12h2.6M18.9 12h2.6M4.9 19.1l1.9-1.9M17.2 6.8l1.9-1.9" />
    </svg>
  );
}

/** Botanical droplet / Sap icon */
export function SapIcon({ size = 16, className, ...rest }: IconProps) {
  return (
    <svg {...baseProps(size, className)} {...rest}>
      <path
        d="M12 3.2C8.5 8 6 11 6 14.3a6 6 0 0 0 12 0C18 11 15.5 8 12 3.2Z"
        fill="currentColor"
        fillOpacity="0.18"
      />
      <path d="M10.2 14.8c.2 1.2 1 2 2.3 2.2" />
    </svg>
  );
}

/** Star Dew / faceted water crystal drop */
export function DewIcon({ size = 16, className, ...rest }: IconProps) {
  return (
    <svg {...baseProps(size, className)} {...rest}>
      <path
        d="M12 2.8 6.5 11.4a6.2 6.2 0 1 0 11 0L12 2.8Z"
        fill="currentColor"
        fillOpacity="0.18"
      />
      <path d="M12 8.2v6.6M9.6 12.2l2.4 2.6 2.4-2.6" />
    </svg>
  );
}

/** Autumn Pollen seed/leaf */
export function PollenIcon({ size = 16, className, ...rest }: IconProps) {
  return (
    <svg {...baseProps(size, className)} {...rest}>
      <path
        d="M19.5 4.5c-5.6.3-10.2 2.9-12.5 7.5a5.5 5.5 0 0 0 5 7.5c4.6-2.3 7.2-6.9 7.5-15Z"
        fill="currentColor"
        fillOpacity="0.18"
      />
      <path d="M5 19l6.5-6.5" />
    </svg>
  );
}

/** Cosmic Essence / Ringed star */
export function CosmosIcon({ size = 16, className, ...rest }: IconProps) {
  return (
    <svg {...baseProps(size, className)} {...rest}>
      <circle cx="12" cy="12" r="4.5" fill="currentColor" fillOpacity="0.2" />
      <ellipse cx="12" cy="12" rx="10" ry="3.8" transform="rotate(-24 12 12)" />
    </svg>
  );
}

/** Full Tree icon (Tree tab) */
export function TreeIcon({ size = 16, className, ...rest }: IconProps) {
  return (
    <svg {...baseProps(size, className)} {...rest}>
      <path
        d="M12 3.2c-3.2 0-5.8 2.2-6.2 5.2A4.2 4.2 0 0 0 6.8 16.5h10.4a4.2 4.2 0 0 0 1-8.1C17.8 5.4 15.2 3.2 12 3.2Z"
        fill="currentColor"
        fillOpacity="0.16"
      />
      <path d="M12 11.5V21M9 21h6M12 14l2.5-2M12 15.5 9.5 13.5" />
    </svg>
  );
}

/** Roots / Taproot icon */
export function RootIcon({ size = 16, className, ...rest }: IconProps) {
  return (
    <svg {...baseProps(size, className)} {...rest}>
      <path d="M4 6h16" strokeOpacity="0.45" />
      <path d="M12 3v8M12 11c0 3.5-2.2 6.5-6 9M12 11c0 3.5 2.2 6.5 6 9M12 12.5v8.5M9.5 15.5l-3 .8M14.5 15.5l3 .8" />
    </svg>
  );
}

/** Trunk / Wood rings & flow icon */
export function TrunkIcon({ size = 16, className, ...rest }: IconProps) {
  return (
    <svg {...baseProps(size, className)} {...rest}>
      <path
        d="M8.5 3.5c.8 5 .8 12-1 17h9c-1.8-5-1.8-12-1-17h-7Z"
        fill="currentColor"
        fillOpacity="0.15"
      />
      <path d="M12 17V7M9.8 10l2.2-2.6L14.2 10" />
    </svg>
  );
}

/** Canopy / Leafy crown icon */
export function CanopyIcon({ size = 16, className, ...rest }: IconProps) {
  return (
    <svg {...baseProps(size, className)} {...rest}>
      <path
        d="M12 4C7.5 4 4 7.2 4 11.2c0 2.5 1.8 4.6 4.3 5.1h7.4c2.5-.5 4.3-2.6 4.3-5.1C20 7.2 16.5 4 12 4Z"
        fill="currentColor"
        fillOpacity="0.18"
      />
      <path d="M12 16.3V20M9.2 11.5c1.1-1.3 2.8-1.8 4.4-1.2" />
    </svg>
  );
}

/** Guardian / Symbiote Wing Crest */
export function GuardianIcon({ size = 16, className, ...rest }: IconProps) {
  return (
    <svg {...baseProps(size, className)} {...rest}>
      <path
        d="M12 7c-2.5-3-7-3.5-8.5-.5-1 2 .5 5.2 3.8 6.5-1.6 1.2-2.1 3.4-.8 4.8 1.4 1.4 4 .5 5.5-2.3 1.5 2.8 4.1 3.7 5.5 2.3 1.3-1.4.8-3.6-.8-4.8 3.3-1.3 4.8-4.5 3.8-6.5C19 3.5 14.5 4 12 7Z"
        fill="currentColor"
        fillOpacity="0.16"
      />
      <path d="M12 6v12" />
    </svg>
  );
}

/** Journal / Botanical Fieldbook */
export function JournalIcon({ size = 16, className, ...rest }: IconProps) {
  return (
    <svg {...baseProps(size, className)} {...rest}>
      <path
        d="M4.5 5.5A2.5 2.5 0 0 1 7 3h12.5v17H7a2.5 2.5 0 0 0-2.5 2.5v-17Z"
        fill="currentColor"
        fillOpacity="0.14"
      />
      <path d="M4.5 18.5A2.5 2.5 0 0 1 7 16h12.5M9 7.5h6M9 11h4.5" />
    </svg>
  );
}

/** Trophy / Laurel Achievement */
export function TrophyIcon({ size = 16, className, ...rest }: IconProps) {
  return (
    <svg {...baseProps(size, className)} {...rest}>
      <path
        d="M7 4h10v5a5 5 0 0 1-10 0V4Z"
        fill="currentColor"
        fillOpacity="0.18"
      />
      <path d="M7 6H4.5a2 2 0 0 0 0 4H7M17 6h2.5a2 2 0 0 1 0 4H17M12 14v4M8.5 20h7" />
    </svg>
  );
}

/** Settings / Brass Gear */
export function SettingsIcon({ size = 16, className, ...rest }: IconProps) {
  return (
    <svg {...baseProps(size, className)} {...rest}>
      <circle cx="12" cy="12" r="3" />
      <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09a1.65 1.65 0 0 0-1-1.51 1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09a1.65 1.65 0 0 0 1.51-1 1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33h.08a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82v.08a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1Z" />
    </svg>
  );
}

/** Sound On / Off */
export function SoundOnIcon({ size = 16, className, ...rest }: IconProps) {
  return (
    <svg {...baseProps(size, className)} {...rest}>
      <path d="M11 5 6 9H3v6h3l5 4V5Z" fill="currentColor" fillOpacity="0.16" />
      <path d="M15.5 8.5a5 5 0 0 1 0 7M18.5 5.8a9 9 0 0 1 0 12.4" />
    </svg>
  );
}

export function SoundOffIcon({ size = 16, className, ...rest }: IconProps) {
  return (
    <svg {...baseProps(size, className)} {...rest}>
      <path d="M11 5 6 9H3v6h3l5 4V5Z" fill="currentColor" fillOpacity="0.12" />
      <path d="m21 9-6 6M15 9l6 6" />
    </svg>
  );
}

/** Bottleneck / Focus target icon */
export function BottleneckIcon({ size = 16, className, ...rest }: IconProps) {
  return (
    <svg {...baseProps(size, className)} {...rest}>
      <path d="M5 4h14l-5.5 6.8V19l-3 1.5v-9.7L5 4Z" fill="currentColor" fillOpacity="0.16" />
    </svg>
  );
}

/** Harmonic Resonance waves */
export function ResonanceIcon({ size = 16, className, ...rest }: IconProps) {
  return (
    <svg {...baseProps(size, className)} {...rest}>
      <path d="M3 12h3l2.2-6 3.6 12 2.4-7.5L16.5 14 18 12h3" />
    </svg>
  );
}

/** Barrier / Cracked rock strata */
export function BarrierIcon({ size = 16, className, ...rest }: IconProps) {
  return (
    <svg {...baseProps(size, className)} {...rest}>
      <rect x="3" y="5" width="18" height="14" rx="2.5" fill="currentColor" fillOpacity="0.12" />
      <path d="M3 12h18M9 5v7M15 12v7" />
    </svg>
  );
}

/** Manual Pulse / Ripples */
export function PulseIcon({ size = 16, className, ...rest }: IconProps) {
  return (
    <svg {...baseProps(size, className)} {...rest}>
      <circle cx="12" cy="12" r="3" fill="currentColor" />
      <circle cx="12" cy="12" r="7" strokeOpacity="0.65" />
      <path d="M12 2v2M12 20v2M2 12h2M20 12h2" />
    </svg>
  );
}

/** Help / Info icon */
export function HelpIcon({ size = 16, className, ...rest }: IconProps) {
  return (
    <svg {...baseProps(size, className)} {...rest}>
      <circle cx="12" cy="12" r="9" />
      <path d="M9.6 9.2a2.5 2.5 0 0 1 4.8.8c0 1.6-2.4 2-2.4 3.4M12 17h.01" />
    </svg>
  );
}

export function CheckIcon({ size = 16, className, ...rest }: IconProps) {
  return (
    <svg {...baseProps(size, className)} {...rest}>
      <path d="m5 12.5 4.5 4.5L19 7.5" />
    </svg>
  );
}

export function LockIcon({ size = 16, className, ...rest }: IconProps) {
  return (
    <svg {...baseProps(size, className)} {...rest}>
      <rect x="5" y="11" width="14" height="9.5" rx="2" fill="currentColor" fillOpacity="0.14" />
      <path d="M8 11V7.5a4 4 0 0 1 8 0V11" />
    </svg>
  );
}

export function CloseIcon({ size = 16, className, ...rest }: IconProps) {
  return (
    <svg {...baseProps(size, className)} {...rest}>
      <path d="M18 6 6 18M6 6l12 12" />
    </svg>
  );
}

export function ChevronDownIcon({ size = 16, className, ...rest }: IconProps) {
  return (
    <svg {...baseProps(size, className)} {...rest}>
      <path d="m6 9 6 6 6-6" />
    </svg>
  );
}

export function ArrowRightIcon({ size = 14, className, ...rest }: IconProps) {
  return (
    <svg {...baseProps(size, className)} {...rest}>
      <path d="M5 12h14M13 6l6 6-6 6" />
    </svg>
  );
}

export function MenuIcon({ size = 16, className, ...rest }: IconProps) {
  return (
    <svg {...baseProps(size, className)} {...rest}>
      <path d="M4 7h16M4 12h16M4 17h12" />
    </svg>
  );
}

export function ArrowUpIcon({ size = 14, className, ...rest }: IconProps) {
  return (
    <svg {...baseProps(size, className)} {...rest}>
      <path d="M12 19V5M6 11l6-6 6 6" />
    </svg>
  );
}

export function CloudIcon({ size = 16, className, ...rest }: IconProps) {
  return (
    <svg {...baseProps(size, className)} {...rest}>
      <path
        d="M7 18h10a4 4 0 0 0 .8-7.9A5.5 5.5 0 0 0 7.2 8.4 4.2 4.2 0 0 0 7 18Z"
        fill="currentColor"
        fillOpacity="0.14"
      />
    </svg>
  );
}

export function ShieldCheckIcon({ size = 16, className, ...rest }: IconProps) {
  return (
    <svg {...baseProps(size, className)} {...rest}>
      <path
        d="M12 3 5 6v5.5c0 4.5 3 8.1 7 9.5 4-1.4 7-5 7-9.5V6l-7-3Z"
        fill="currentColor"
        fillOpacity="0.14"
      />
      <path d="m9 12 2 2 4-4" />
    </svg>
  );
}

export function SaveIcon({ size = 16, className, ...rest }: IconProps) {
  return (
    <svg {...baseProps(size, className)} {...rest}>
      <path d="M5 4h11l3 3v13H5V4Z" fill="currentColor" fillOpacity="0.12" />
      <path d="M8 4v5h7V4M8 20v-6h8v6" />
    </svg>
  );
}

export function CopyIcon({ size = 16, className, ...rest }: IconProps) {
  return (
    <svg {...baseProps(size, className)} {...rest}>
      <rect x="9" y="9" width="11" height="11" rx="2" />
      <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" />
    </svg>
  );
}

export function DownloadIcon({ size = 16, className, ...rest }: IconProps) {
  return (
    <svg {...baseProps(size, className)} {...rest}>
      <path d="M12 4v11m0 0-4-4m4 4 4-4M4 19h16" />
    </svg>
  );
}

export function UploadIcon({ size = 16, className, ...rest }: IconProps) {
  return (
    <svg {...baseProps(size, className)} {...rest}>
      <path d="M12 15V4m0 0-4 4m4-4 4 4M4 19h16" />
    </svg>
  );
}

export function CameraIcon({ size = 16, className, ...rest }: IconProps) {
  return (
    <svg {...baseProps(size, className)} {...rest}>
      <path d="M4 8.5A2 2 0 0 1 6 6.5h2l1.4-2h5.2l1.4 2h2a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2v-9Z" />
      <circle cx="12" cy="13" r="3.2" />
    </svg>
  );
}

export function SmartphoneIcon({ size = 16, className, ...rest }: IconProps) {
  return (
    <svg {...baseProps(size, className)} {...rest}>
      <rect x="6" y="2.5" width="12" height="19" rx="2.5" />
      <path d="M11 18h2" />
    </svg>
  );
}

export function SymphonyIcon({ size = 16, className, ...rest }: IconProps) {
  return (
    <svg {...baseProps(size, className)} {...rest}>
      <path d="M9 18V6l10-2v12" />
      <circle cx="6.5" cy="18" r="2.5" fill="currentColor" fillOpacity="0.2" />
      <circle cx="16.5" cy="16" r="2.5" fill="currentColor" fillOpacity="0.2" />
    </svg>
  );
}

export function AutomationIcon({ size = 16, className, ...rest }: IconProps) {
  return (
    <svg {...baseProps(size, className)} {...rest}>
      <path d="M21 12a9 9 0 0 0-15.4-6.4L3 8" />
      <path d="M3 3v5h5" />
      <path d="M3 12a9 9 0 0 0 15.4 6.4L21 16" />
      <path d="M16 16h5v5" />
    </svg>
  );
}

export function InfinityIcon({ size = 16, className, ...rest }: IconProps) {
  return (
    <svg {...baseProps(size, className)} {...rest}>
      <path d="M18.2 8.2a3.8 3.8 0 1 1 0 7.6c-2.6 0-4.7-2.6-6.2-3.8-1.5-1.2-3.6-3.8-6.2-3.8a3.8 3.8 0 1 0 0 7.6c2.6 0 4.7-2.6 6.2-3.8 1.5-1.2 3.6-3.8 6.2-3.8Z" />
    </svg>
  );
}

export function MoonIcon({ size = 16, className, ...rest }: IconProps) {
  return (
    <svg {...baseProps(size, className)} {...rest}>
      <path
        d="M20 14.5A8 8 0 0 1 9.5 4a8.2 8.2 0 1 0 10.5 10.5Z"
        fill="currentColor"
        fillOpacity="0.18"
      />
    </svg>
  );
}

export function SparkleIcon({ size = 16, className, ...rest }: IconProps) {
  return (
    <svg {...baseProps(size, className)} {...rest}>
      <path
        d="M12 3l2.2 6.8L21 12l-6.8 2.2L12 21l-2.2-6.8L3 12l6.8-2.2L12 3Z"
        fill="currentColor"
        fillOpacity="0.2"
      />
    </svg>
  );
}

/** Bespoke geometric emblem per Guardian */
export function GuardianEmblem({
  id,
  size = 20,
  className,
}: {
  id: GuardianId;
  size?: number;
  className?: string;
}) {
  switch (id) {
    case 'micelio_batedor':
      return (
        <svg {...baseProps(size, className)}>
          <path d="M5 13a7 7 0 0 1 14 0H5Z" fill="currentColor" fillOpacity="0.2" />
          <path d="M10 13v6a2 2 0 0 0 4 0v-6M9 9.5h.01M14.5 9h.01" />
        </svg>
      );
    case 'tatu_cristal':
      return (
        <svg {...baseProps(size, className)}>
          <path d="m12 3 7 6-7 12L5 9l7-6Z" fill="currentColor" fillOpacity="0.2" />
          <path d="M5 9h14M12 3v18" />
        </svg>
      );
    case 'verme_magma':
      return (
        <svg {...baseProps(size, className)}>
          <path
            d="M12 3c2.5 3 5 5.4 5 9.2a5 5 0 1 1-10 0c0-2.1 1-3.8 2-5.2.3 1.4 1.2 2.2 2 2.2 0-2.5.4-4.5 1-6.2Z"
            fill="currentColor"
            fillOpacity="0.2"
          />
        </svg>
      );
    case 'nautilus_osmotico':
      return (
        <svg {...baseProps(size, className)}>
          <path d="M12 12a2 2 0 1 1 2 2 4 4 0 1 1-4-4 6.5 6.5 0 1 1 6.5 6.5A8.5 8.5 0 0 1 4 12" />
        </svg>
      );
    case 'valvula_abissal':
      return (
        <svg {...baseProps(size, className)}>
          <circle cx="12" cy="12" r="8" fill="currentColor" fillOpacity="0.14" />
          <path d="M12 4v16M4 12h16M7 7l10 10" />
        </svg>
      );
    case 'sapo_prisma':
      return (
        <svg {...baseProps(size, className)}>
          <path d="M12 4 3.5 19h17L12 4Z" fill="currentColor" fillOpacity="0.18" />
          <path d="M12 4v15M7.8 11.5h8.4" />
        </svg>
      );
    case 'mariposa_lumen':
      return <GuardianIcon size={size} className={className} />;
    case 'beija_estrela':
      return <SparkleIcon size={size} className={className} />;
    case 'coruja_eclipse':
      return (
        <svg {...baseProps(size, className)}>
          <circle cx="12" cy="12" r="8" fill="currentColor" fillOpacity="0.14" />
          <circle cx="9.2" cy="11" r="1.5" />
          <circle cx="14.8" cy="11" r="1.5" />
          <path d="m12 13-1.2 2h2.4L12 13Z" />
        </svg>
      );
    case 'golem_raiz':
      return (
        <svg {...baseProps(size, className)}>
          <path d="M6 19 8 5h8l2 14H6Z" fill="currentColor" fillOpacity="0.18" />
          <path d="M9.5 10h1.5M13 10h1.5M9.5 14.5h5" />
        </svg>
      );
    case 'medusa_eter':
      return (
        <svg {...baseProps(size, className)}>
          <path d="M5 12a7 7 0 0 1 14 0H5Z" fill="currentColor" fillOpacity="0.2" />
          <path d="M8 12v7M12 12v8M16 12v6" />
        </svg>
      );
    case 'fenix_semente':
      return (
        <svg {...baseProps(size, className)}>
          <path
            d="M12 4c3 2.5 7 3.5 9 2-1.2 4.2-4 7-9 13-5-6-7.8-8.8-9-13 2 1.5 6 .5 9-2Z"
            fill="currentColor"
            fillOpacity="0.2"
          />
          <path d="M12 6v12" />
        </svg>
      );
  }
}

/** Bespoke Planet Emblem */
export function PlanetEmblem({
  id,
  size = 20,
  className,
}: {
  id: PlanetId;
  size?: number;
  className?: string;
}) {
  switch (id) {
    case 'gaia':
      return (
        <svg {...baseProps(size, className)}>
          <circle cx="12" cy="12" r="8" fill="currentColor" fillOpacity="0.18" />
          <path d="M6 11c2.5 0 3.5-2 5.5-2s2.5 2 4.5 2 2-1 2-1M7 16c2-1 4-1 5.5 0s3.5 0 4.5-1" />
        </svg>
      );
    case 'cristalia':
      return (
        <svg {...baseProps(size, className)}>
          <path d="m12 3 8 9-8 9-8-9 8-9Z" fill="currentColor" fillOpacity="0.2" />
          <path d="M12 3v18M4 12h16" />
        </svg>
      );
    case 'ignis':
      return (
        <svg {...baseProps(size, className)}>
          <circle cx="12" cy="12" r="7.5" fill="currentColor" fillOpacity="0.2" />
          <path d="M7.5 14.5c2-2.5 3.5 1 5.5-1.5s2-3.5 3-3.5M12 2.5v2M12 19.5v2" />
        </svg>
      );
    case 'vespera':
      return <CosmosIcon size={size} className={className} />;
    case 'eter':
      return (
        <svg {...baseProps(size, className)}>
          <circle cx="12" cy="12" r="3" fill="currentColor" />
          <path d="M12 4a8 8 0 0 1 8 8M12 20a8 8 0 0 1-8-8M5.5 7.5a7 7 0 0 1 11 0" />
        </svg>
      );
  }
}

/** Bespoke Rare World Event Emblem */
export function EventEmblem({
  kind,
  size = 16,
  className,
}: {
  kind: WorldEventKind;
  size?: number;
  className?: string;
}) {
  if (kind === 'bioluminescent_spore') {
    return (
      <svg {...baseProps(size, className)}>
        <path d="M5 13a7 7 0 0 1 14 0H5Z" fill="currentColor" fillOpacity="0.24" />
        <path d="M10 13v6h4v-6" />
      </svg>
    );
  }
  if (kind === 'dew_comet') {
    return (
      <svg {...baseProps(size, className)}>
        <circle cx="16.5" cy="7.5" r="3.2" fill="currentColor" fillOpacity="0.25" />
        <path d="M13.5 10.5 4 20M11 8l-5 5M16 13l-5 5" />
      </svg>
    );
  }
  return <SparkleIcon size={size} className={className} />;
}
