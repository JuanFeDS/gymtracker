interface SetIconProps {
    name: string;
    size?: number;
}

const SetIcon: React.FC<SetIconProps> = ({ name, size = 24 }) => (
    <img
        className="set-icon"
        src={`${import.meta.env.BASE_URL}icons/set/${name}.png`}
        width={size}
        height={size}
        alt=""
        aria-hidden="true"
    />
);

export default SetIcon;
