import React from 'react';

interface BottomNavProps {
  activeTab: string;
  setActiveTab: (tab: string) => void;
}

const iconProps = {
  xmlns: 'http://www.w3.org/2000/svg',
  width: 22,
  height: 22,
  viewBox: '0 0 24 24',
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: 2.2,
  strokeLinecap: 'round' as const,
  strokeLinejoin: 'round' as const
};

const TABS = [
  {
    id: 'meals',
    label: 'Comida',
    icon: (
      <svg {...iconProps}><path d="M3 2v7c0 1.1.9 2 2 2h4a2 2 0 0 0 2-2V2" /><path d="M7 2v20" /><path d="M21 15V2a5 5 0 0 0-5 5v6c0 1.1.9 2 2 2h3Zm0 0v7" /></svg>
    )
  },
  {
    id: 'weight',
    label: 'Peso',
    icon: (
      <svg {...iconProps}><path d="M7 21a4 4 0 0 1-4-4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v12a4 4 0 0 1-4 4H7z" /><path d="M8 9a5 5 0 0 1 8 0" /><path d="m12 9 2-2" /></svg>
    )
  },
  {
    id: 'profile',
    label: 'Perfil',
    icon: (
      <svg {...iconProps}><path d="M12 12a5 5 0 1 0-5-5 5 5 0 0 0 5 5Z" /><path d="M20 21a8 8 0 0 0-16 0" /></svg>
    )
  }
];

const BottomNav: React.FC<BottomNavProps> = ({ activeTab, setActiveTab }) => (
  <nav className="tabbar" aria-label="Secciones">
    {TABS.map((tab) => (
      <button
        key={tab.id}
        onClick={() => setActiveTab(tab.id)}
        aria-current={activeTab === tab.id ? 'page' : undefined}
      >
        {tab.icon}
        <span>{tab.label}</span>
      </button>
    ))}
  </nav>
);

export default BottomNav;
