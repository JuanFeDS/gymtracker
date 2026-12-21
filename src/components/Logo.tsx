interface LogoProps {
    size?: number;
}

const Logo: React.FC<LogoProps> = ({ size = 40 }) => (
    <svg xmlns="http://www.w3.org/2000/svg" width={size} height={size} viewBox="40 40 432 432" role="img" aria-label="Root">
        <polygon points="256,56 428,156 428,356 256,456 84,356 84,156" fill="#14532d" stroke="#4ade80" strokeWidth="10" strokeLinejoin="round" />
        <circle cx="256" cy="168" r="30" fill="#bbf7d0" />
        <path d="M256 214 C256 214 256 330 256 376" stroke="#bbf7d0" strokeWidth="22" strokeLinecap="round" fill="none" />
        <path d="M256 290 C216 290 176 262 170 214 C214 214 252 242 256 290Z" fill="#4ade80" />
        <path d="M256 290 C296 290 336 262 342 214 C298 214 260 242 256 290Z" fill="#4ade80" />
    </svg>
);

export default Logo;
