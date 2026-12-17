type ZeiniLogoProps = {
  variant?: "header" | "tvbug" | "square" | "footer" | "modal";
  className?: string;
  gid?: string;
  svgId?: string;
};

const viewBoxByVariant: Record<NonNullable<ZeiniLogoProps["variant"]>, string> = {
  header: "36 175 1008 755",
  tvbug: "36 175 1008 755",
  footer: "36 175 1008 755",
  modal: "36 175 1008 755",
  square: "0 0 1080 1080",
};

const classByVariant: Record<NonNullable<ZeiniLogoProps["variant"]>, string> = {
  header: "logo-header",
  tvbug: "logo-tv-bug",
  square: "logo-square",
  footer: "logo-footer",
  modal: "logo-modal",
};

/**
 * Emblem of ZEINI CANAL INFO — reproduced exactly from the official original artwork.
 */
export function ZeiniLogo({
  variant = "header",
  className,
  gid = "zeiniGrad",
  svgId,
}: ZeiniLogoProps) {
  return (
    <svg
      id={svgId}
      xmlns="http://www.w3.org/2000/svg"
      viewBox={viewBoxByVariant[variant]}
      role="img"
      aria-label="ZEINI CANAL INFO — J'ai une nation qui m'attend"
      className={className ?? classByVariant[variant]}
    >
      <defs>
        <linearGradient id={gid} x1="56" y1="440" x2="358" y2="505" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#029BE0" />
          <stop offset="48%" stopColor="#077EC0" />
          <stop offset="100%" stopColor="#0B5C98" />
        </linearGradient>
      </defs>
      <rect x="0" y="0" width="1080" height="1080" fill="#F5F5F5" />
      <circle cx="207" cy="472" r="151" fill={`url(#${gid})`} />
      <polygon
        points="157,379 303,472 157,565"
        fill="#FFFFFF"
        stroke="#FFFFFF"
        strokeWidth="26"
        strokeLinejoin="round"
      />
      <g fill="none" stroke="#062A4E" strokeWidth="6.8" strokeLinecap="butt" strokeLinejoin="miter">
        <line x1="434" y1="205" x2="434" y2="256" strokeWidth="7" />
        <polyline points="415,206 426,230 415,255" />
        <polyline points="453,206 442,230 453,255" />
        <line x1="425" y1="230" x2="443" y2="230" />
        <circle cx="476" cy="241" r="12.2" strokeWidth="6.5" />
        <polyline points="520,206 499,217 516,230 499,243 520,254" strokeWidth="6.5" />
        <line x1="533" y1="205" x2="533" y2="256" strokeWidth="7" />
        <polyline points="568,206 547,217 564,230 547,243 568,254" strokeWidth="6.5" />
        <polyline points="640,206 619,219 637,237 618,255" strokeWidth="6.5" />
        <polyline points="651,255 666,206 681,255" strokeWidth="6.5" />
        <circle cx="702" cy="241" r="12" strokeWidth="6.5" />
        <line x1="731" y1="205" x2="731" y2="256" strokeWidth="6.8" />
        <circle cx="720" cy="210" r="4.3" fill="#062A4E" stroke="none" />
        <circle cx="742" cy="210" r="4.3" fill="#062A4E" stroke="none" />
        <circle cx="780" cy="241" r="12" strokeWidth="6.5" />
        <line x1="803" y1="205" x2="803" y2="256" strokeWidth="6.8" />
        <ellipse cx="861" cy="231" rx="17" ry="24" strokeWidth="6.8" />
        <circle cx="861" cy="231" r="5" fill="#062A4E" stroke="none" />
        <circle cx="901" cy="241" r="12" strokeWidth="6.5" />
        <line x1="923" y1="205" x2="923" y2="256" strokeWidth="6.6" />
        <line x1="945" y1="205" x2="945" y2="256" strokeWidth="6.6" />
        <line x1="923" y1="243" x2="945" y2="218" strokeWidth="6.4" />
        <circle cx="966" cy="241" r="11.8" strokeWidth="6.5" />
        <line x1="986" y1="205" x2="986" y2="256" strokeWidth="6.8" />
      </g>
      <g fill="#062A4E">
        <path d="M 410 318 H 543 V 346 L 458 453 H 545 V 486 H 408 V 458 L 493 351 H 410 Z" />
        <path d="M 574 318 H 694 V 350 H 612 V 386 H 680 V 417 H 612 V 454 H 696 V 486 H 574 Z" />
        <rect x="724" y="318" width="38" height="168" />
        <path d="M 794 318 H 827 L 889 412 V 318 H 926 V 486 H 893 L 831 392 V 486 H 794 Z" />
        <rect x="954" y="318" width="38" height="168" />
        <path d="M 514.8 545.8 A 63 63 0 1 0 514.8 630.2 L 494.0 611.4 A 35 35 0 1 1 494.0 564.6 Z" />
        <path
          fillRule="evenodd"
          d="M 571 526 H 599 L 646 650 H 616 L 606 622 H 564 L 554 650 H 524 Z M 585 557 L 571 598 H 599 Z"
        />
        <path d="M 664 526 H 689 L 736 598 V 526 H 764 V 650 H 739 L 692 578 V 650 H 664 Z" />
        <path
          fillRule="evenodd"
          d="M 827 526 H 855 L 902 650 H 872 L 862 622 H 820 L 810 650 H 780 Z M 841 557 L 827 598 H 855 Z"
        />
        <path d="M 918 526 H 946 V 625 H 1002 V 650 H 918 Z" />
        <rect x="410" y="690" width="25" height="106" />
        <path d="M 458 690 H 480 L 520 752 V 690 H 545 V 796 H 523 L 483 734 V 796 H 458 Z" />
        <path d="M 569 690 H 643 V 712 H 594 V 735 H 636 V 757 H 594 V 796 H 569 Z" />
        <path
          fillRule="evenodd"
          d="M 708 688 A 55 55 0 1 1 707.99 688 Z M 708 713 A 30 30 0 1 0 708.01 713 Z"
        />
      </g>
      <text
        x="540"
        y="892"
        textAnchor="middle"
        fill="#062A4E"
        fontFamily="'Montserrat', 'Segoe UI', Arial, sans-serif"
        fontSize="61"
        fontWeight="600"
        letterSpacing="-0.4"
      >
        J’ai une nation qui m’attend
      </text>
    </svg>
  );
}

export default ZeiniLogo;
