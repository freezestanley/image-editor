import React from 'react';

interface PanelProps {
  title: string;
  children: React.ReactNode;
  panelName: string;
  panelStates: Record<string, boolean>;
  panelPositions: Record<string, { x: number; y: number }>;
  draggingPanel: string | null;
  onTogglePanel: (panelName: string) => void;
  onPanelMouseDown: (e: React.MouseEvent, panelName: string) => void;
  className?: string;
}

const Panel: React.FC<PanelProps> = ({
  title,
  children,
  panelName,
  panelStates,
  panelPositions,
  draggingPanel,
  onTogglePanel,
  onPanelMouseDown,
  className = ''
}) => {
  const isOpen = panelStates[panelName];
  const position = panelPositions[panelName] || { x: 20, y: 80 };

  return (
    <div
      className={`panel ${className}`}
      style={{
        left: `${position.x}px`,
        top: `${position.y}px`
      }}
    >
      <div
        className="panel-header"
        onClick={() => onTogglePanel(panelName)}
        onMouseDown={(e) => onPanelMouseDown(e, panelName)}
        style={{ cursor: draggingPanel === panelName ? 'grabbing' : 'grab' }}
      >
        <h3>{title}</h3>
        <button className="panel-toggle">
          {isOpen ? '▼' : '▶'}
        </button>
      </div>
      {isOpen && (
        <div className="panel-content">
          {children}
        </div>
      )}
    </div>
  );
};

export default Panel;