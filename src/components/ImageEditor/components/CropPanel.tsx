import React from 'react';

interface CropPanelProps {
  cropMode: boolean;
  cropAspectRatio: string;
  panelStates: { crop: boolean };
  panelPositions: { crop: { x: number; y: number } };
  draggingPanel: string | null;
  onSetCropAspectRatio: (ratio: string) => void;
  onToggleCropMode: () => void;
  onSelectAllCrop: () => void;
  onTogglePanel: (panelName: 'crop') => void;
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
    <div
      className="crop-panel"
      style={{
        right: `${panelPositions.crop.x}px`,
        top: `${panelPositions.crop.y}px`
      }}
    >
      <div
        className="panel-header"
        onClick={() => onTogglePanel('crop')}
        onMouseDown={(e) => onPanelMouseDown(e, 'crop')}
        style={{ cursor: draggingPanel === 'crop' ? 'grabbing' : 'grab' }}
      >
        <h3>裁剪工具</h3>
        <button className="panel-toggle">
          {panelStates.crop ? '▼' : '▶'}
        </button>
      </div>
      <div style={{ padding: '20px' }}>
        {panelStates.crop && (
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
        )}
      </div>
    </div>
  );
};

export default CropPanel;