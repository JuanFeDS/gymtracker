import { useState, useEffect } from 'react';
import BottomNav from './BottomNav';

interface LayoutProps {
    activeTab: string;
    onTabChange: (tab: string) => void;
    children: React.ReactNode;
}

const Layout: React.FC<LayoutProps> = ({ activeTab, onTabChange, children }) => {
    const [theme, setTheme] = useState<'light' | 'dark'>(() => {
        return (localStorage.getItem('root-theme') as 'light' | 'dark') || 'light';
    });

    useEffect(() => {
        document.documentElement.className = theme;
        localStorage.setItem('root-theme', theme);
    }, [theme]);

    const toggleTheme = () => setTheme((prev) => (prev === 'light' ? 'dark' : 'light'));

    return (
        <div className="app-shell">
            {/* Theme Toggle Button */}
            <button onClick={toggleTheme} className="theme-toggle" aria-label="Cambiar tema">
                {theme === 'light' ? (
                    <svg
                        xmlns="http://www.w3.org/2000/svg"
                        width="20"
                        height="20"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="2"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                    >
                        <path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z" />
                    </svg>
                ) : (
                    <svg
                        xmlns="http://www.w3.org/2000/svg"
                        width="20"
                        height="20"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="2"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                    >
                        <circle cx="12" cy="12" r="4" />
                        <path d="M12 2v2" />
                        <path d="M12 20v2" />
                        <path d="m4.93 4.93 1.41 1.41" />
                        <path d="m17.66 17.66 1.41 1.41" />
                        <path d="M2 12h2" />
                        <path d="M20 12h2" />
                        <path d="m6.34 17.66-1.41 1.41" />
                        <path d="m19.07 4.93-1.41 1.41" />
                    </svg>
                )}
            </button>

            <main className="app-main">
                <div className="animate-fade-in app-fade" key={activeTab}>
                    {children}
                </div>
            </main>

            <BottomNav activeTab={activeTab} setActiveTab={onTabChange} />
        </div>
    );
};

export default Layout;
