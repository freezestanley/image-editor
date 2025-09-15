import React from 'react';
import { HistoryState } from '../index';
import Panel from './Panel';

interface HistoryPanelProps {
  history: HistoryState[];
  historyIndex: number;
  panelStates: { history: boolean };
  panelPositions: { history: { x: number; y: number } };
  draggingPanel: string | null;
  onHistoryItemClick: (index: number) => void;
  onClearHistory: () => void;
  onTogglePanel: (panelName: string) => void;
  onPanelMouseDown: (e: React.MouseEvent, panelName: string) => void;
}

const HistoryPanel: React.FC<HistoryPanelProps> = ({
  history,
  historyIndex,
  panelStates,
  panelPositions,
  draggingPanel,
  onHistoryItemClick,
  onClearHistory,
  onTogglePanel,
  onPanelMouseDown
}) => {
  return (
    <Panel
      title="历史记录"
      panelName="history"
      panelStates={panelStates}
      panelPositions={panelPositions}
      draggingPanel={draggingPanel}
      onTogglePanel={onTogglePanel}
      onPanelMouseDown={onPanelMouseDown}
      className="history-panel"
    >
      <div className="history-list">
        {history.map((state, index) => (
          <div
            key={state.operation.id}
            className={`history-item ${index === historyIndex ? 'active' : ''}`}
            onClick={() => {
              if (index !== historyIndex) {
                onHistoryItemClick(index);
              }
            }}
          >
            <div className="history-item-icon">
              {state.operation.type === 'transform' && '🔄'}
              {state.operation.type === 'filter' && '🎨'}
              {state.operation.type === 'text' && '📝'}
              {state.operation.type === 'draw' && '🖊️'}
              {state.operation.type === 'crop' && '✂️'}
              {state.operation.type === 'initial' && '📷'}
            </div>
            <div className="history-item-info">
              <div className="history-item-title">{state.operation.description}</div>
              <div className="history-item-time">
                {state.operation.timestamp.toLocaleTimeString('zh-CN', {
                  hour: '2-digit',
                  minute: '2-digit',
                  second: '2-digit'
                })}
              </div>
            </div>
            {index === historyIndex && <div className="history-item-current">●</div>}
          </div>
        ))}
      </div>
      {history.length > 1 && (
        <div className="history-actions">
          <button
            className="history-action-btn"
            onClick={onClearHistory}
          >
            清空历史记录
          </button>
        </div>
      )}
    </Panel>
  );
};

export default HistoryPanel;