import React from 'react';
import Panel from './Panel';

interface CropPanelProps {
  cropMode: boolean;
  cropAspectRatio: string;
  panelStates: { crop: boolean };
  panelPositions: { crop: { x: number; y: number } };
  draggingPanel: string | null;
  onSetCropAspectRatio: (ratio: string) => void;
  onToggleCropMode: () => void;
  onSelectAllCrop: () => void;
  onTogglePanel: (panelName: string) => void;
  onPanelMouseDown: (e: React.MouseEvent, panelName: string) => void;
}

const CropPanel: React.FC<CropPanelProps> = ({
  cropMode,
  cropAspectRatio,
  panelStates,
  panelPositions,
  draggingPanel,
  onSetCropAspectRatio,
  onToggleCropMode,
  onSelectAllCrop,
  onTogglePanel,
  onPanelMouseDown
}) => {
  return (
    <Panel
      title="裁剪工具"
      panelName="crop"
      panelStates={panelStates}
      panelPositions={panelPositions}
      draggingPanel={draggingPanel}
      onTogglePanel={onTogglePanel}
      onPanelMouseDown={onPanelMouseDown}
      className="crop-panel"
    >
      <div className="crop-panel-content">
        <div className="crop-controls-panel">
          <div className="crop-group">
            <label>裁剪比例</label>
            <div className="crop-ratio-buttons">
              <button
                className={`crop-ratio-btn ${cropAspectRatio === 'free' ? 'active' : ''}`}
                onClick={() => onSetCropAspectRatio('free')}
              >
                自由
              </button>
              <button
                className={`crop-ratio-btn ${cropAspectRatio === '1:1' ? 'active' : ''}`}
                onClick={() => onSetCropAspectRatio('1:1')}
              >
                1:1
              </button>
              <button
                className={`crop-ratio-btn ${cropAspectRatio === '4:3' ? 'active' : ''}`}
                onClick={() => onSetCropAspectRatio('4:3')}
              >
                4:3
              </button>
              <button
                className={`crop-ratio-btn ${cropAspectRatio === '16:9' ? 'active' : ''}`}
                onClick={() => onSetCropAspectRatio('16:9')}
              >
                16:9
              </button>
              <button
                className={`crop-ratio-btn ${cropAspectRatio === '3:2' ? 'active' : ''}`}
                onClick={() => onSetCropAspectRatio('3:2')}
              >
                3:2
              </button>
            </div>
          </div>
          <div className="crop-group">
            <button
              className="crop-action-btn"
              onClick={onSelectAllCrop}
            >
              选择全部
            </button>
          </div>
          <div className="crop-group">
            <button
              className="crop-action-btn"
              onClick={onToggleCropMode}
            >
              {cropMode ? '退出裁剪模式' : '开始裁剪'}
            </button>
          </div>
        </div>
        <p className="tip">点击并拖拽来选择裁剪区域，拖拽控制点来调整大小</p>
      </div>
    </Panel>
  );
};

export default CropPanel;