interface LogoProps {
    size?: number;
}

const Logo: React.FC<LogoProps> = ({ size = 40 }) => (
    <img
        src={`${import.meta.env.BASE_URL}icons/logo.png`}
        width={size}
        height={size}
        alt="Root"
        style={{ display: 'block' }}
    />
);

export default Logo;
