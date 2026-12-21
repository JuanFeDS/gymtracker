interface PageHeaderProps {
    subtitle: string;
    title: string;
}

const PageHeader: React.FC<PageHeaderProps> = ({ subtitle, title }) => (
    <header className="page-band">
        <p className="page-band__eyebrow">{subtitle}</p>
        <h1 className="page-band__title">{title}</h1>
    </header>
);

export default PageHeader;
