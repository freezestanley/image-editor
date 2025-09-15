import React, { useState } from 'react';

interface BottomToolbarProps {
  transform: {
    scale: number;
    rotation: number;
  };
  onScaleChange: (scale: number) => void;
  onRotationChange: (rotation: number) => void;
}

const BottomToolbar: React.FC<BottomToolbarProps> = ({
  transform,
  onScaleChange,
  onRotationChange
}) => {
  const [scaleInput, setScaleInput] = useState(String(Math.round(transform.scale * 100)));
  const [rotationInput, setRotationInput] = useState(String(transform.rotation));

  const handleScaleInputChange = (value: string) => {
    setScaleInput(value);
    const numValue = parseInt(value);
    if (!isNaN(numValue) && numValue >= 10 && numValue <= 200) {
      onScaleChange(numValue / 100);
    }
  };

  const handleRotationInputChange = (value: string) => {
    setRotationInput(value);
    const numValue = parseInt(value);
    if (!isNaN(numValue) && numValue >= -180 && numValue <= 180) {
      onRotationChange(numValue);
    }
  };

  const handleScaleInputBlur = () => {
    const numValue = parseInt(scaleInput);
    if (isNaN(numValue)) {
      setScaleInput(String(Math.round(transform.scale * 100)));
    } else if (numValue < 10) {
      setScaleInput('10');
      onScaleChange(0.1);
    } else if (numValue > 200) {
      setScaleInput('200');
      onScaleChange(2);
    }
  };

  const handleRotationInputBlur = () => {
    const numValue = parseInt(rotationInput);
    if (isNaN(numValue)) {
      setRotationInput(String(transform.rotation));
    } else if (numValue < -180) {
      setRotationInput('-180');
      onRotationChange(-180);
    } else if (numValue > 180) {
      setRotationInput('180');
      onRotationChange(180);
    }
  };

  return (
    <div className="bottom-toolbar">
      {/* Scale Control */}
      <div className="toolbar-control-group">
        <label className="toolbar-label">缩放</label>
        <div className="slider-container">
          <div className="slider-wrapper">
            <input
              type="range"
              min="10"
              max="200"
              value={transform.scale * 100}
              onChange={(e) => {
                const value = parseInt(e.target.value);
                onScaleChange(value / 100);
                setScaleInput(String(value));
              }}
              className="modern-slider scale-slider"
            />
            <div className="slider-track">
              <div
                className="slider-fill"
                style={{ width: `${((transform.scale * 100 - 10) / 190) * 100}%` }}
              />
            </div>
          </div>
          <div className="slider-ticks">
            {[10, 50, 100, 150, 200].map((tick) => (
              <span key={tick} className="slider-tick">{tick}%</span>
            ))}
          </div>
        </div>
        <div className="input-container">
          <input
            type="number"
            min="10"
            max="200"
            value={scaleInput}
            onChange={(e) => handleScaleInputChange(e.target.value)}
            onBlur={handleScaleInputBlur}
            className="value-input"
          />
          <span className="input-suffix">%</span>
        </div>
      </div>

      <div className="toolbar-separator"></div>

      {/* Rotation Control */}
      <div className="toolbar-control-group">
        <label className="toolbar-label">旋转</label>
        <div className="slider-container">
          <div className="slider-wrapper">
            <input
              type="range"
              min="-180"
              max="180"
              value={transform.rotation}
              onChange={(e) => {
                const value = parseInt(e.target.value);
                onRotationChange(value);
                setRotationInput(String(value));
              }}
              className="modern-slider rotation-slider"
            />
            <div className="slider-track">
              <div
                className="slider-fill"
                style={{ width: `${((transform.rotation + 180) / 360) * 100}%` }}
              />
            </div>
          </div>
          <div className="slider-ticks">
            {[-180, -90, 0, 90, 180].map((tick) => (
              <span key={tick} className="slider-tick">{tick}°</span>
            ))}
          </div>
        </div>
        <div className="input-container">
          <input
            type="number"
            min="-180"
            max="180"
            value={rotationInput}
            onChange={(e) => handleRotationInputChange(e.target.value)}
            onBlur={handleRotationInputBlur}
            className="value-input"
          />
          <span className="input-suffix">°</span>
        </div>
      </div>
    </div>
  );
};

export default BottomToolbar;