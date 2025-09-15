import React, { useRef, useEffect, useCallback } from 'react';
import { Transform, Filter, TextElement, DrawingPath } from '../index';

interface CanvasProps {
  width: number;
  height: number;
  theme: string;
  transform: Transform;
  filter: Filter;
  textElements: TextElement[];
  drawingPaths: DrawingPath[];
  selectedTextId: string | null;
  isLoaded: boolean;
  cropMode: boolean;
  cropRect: { x: number; y: number; width: number; height: number };
  currentPath: DrawingPath | null;
  tool: string;
  isDrawing: boolean;
  isDraggingText: boolean;
  imageRef: React.RefObject<HTMLImageElement | null>;
  onCanvasClick: (e: React.MouseEvent<HTMLCanvasElement>) => void;
  onMouseDown: (e: React.MouseEvent<HTMLCanvasElement>) => void;
  onMouseMove: (e: React.MouseEvent<HTMLCanvasElement>) => void;
  onMouseUp: () => void;
  onCropMouseDown: (e: React.MouseEvent, handle?: string) => void;
  onCropMouseMove: (e: React.MouseEvent) => void;
  onCropMouseUp: () => void;
  applyFilters: (ctx: CanvasRenderingContext2D) => void;
  applyAdvancedFilters: (ctx: CanvasRenderingContext2D, imageData: ImageData) => void;
  applyVignette: (ctx: CanvasRenderingContext2D, width: number, height: number) => void;
  isPointInText: (text: TextElement, x: number, y: number, ctx: CanvasRenderingContext2D) => boolean;
}

const Canvas: React.FC<CanvasProps> = ({
  width,
  height,
  theme,
  transform,
  filter,
  textElements,
  drawingPaths,
  selectedTextId,
  isLoaded,
  cropMode,
  cropRect,
  currentPath,
  tool,
  isDrawing,
  isDraggingText,
  imageRef,
  onCanvasClick,
  onMouseDown,
  onMouseMove,
  onMouseUp,
  onCropMouseDown,
  onCropMouseMove,
  onCropMouseUp,
  applyFilters,
  applyAdvancedFilters,
  applyVignette,
  isPointInText
}) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  const drawImage = useCallback(() => {
    const canvas = canvasRef.current;
    const image = imageRef.current;
    if (!canvas || !image || !isLoaded) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.save();

    ctx.translate(canvas.width / 2, canvas.height / 2);
    ctx.scale(transform.scale, transform.scale);
    ctx.rotate((transform.rotation * Math.PI) / 180);
    ctx.transform(1, transform.skewY, transform.skewX, 1, 0, 0);
    ctx.translate(transform.translateX, transform.translateY);

    applyFilters(ctx);

    ctx.drawImage(
      image,
      -image.width / 2,
      -image.height / 2,
      image.width,
      image.height
    );

    ctx.restore();

    // 应用高级滤镜效果 (像素级处理)
    if (filter.gamma !== 1 || filter.highlights !== 0 || filter.shadows !== 0 || filter.warmth !== 0 || filter.coolness !== 0) {
      const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
      applyAdvancedFilters(ctx, imageData);
    }

    // 应用晕影效果
    applyVignette(ctx, canvas.width, canvas.height);

    drawingPaths.forEach(path => {
      ctx.save();
      ctx.strokeStyle = path.color;
      ctx.lineWidth = path.width;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';

      if (path.brushType === 'eraser') {
        ctx.globalCompositeOperation = 'destination-out';
      }

      ctx.beginPath();

      if (path.shapeType && path.startPoint && path.endPoint) {
        // 绘制形状
        const startX = path.startPoint.x;
        const startY = path.startPoint.y;
        const endX = path.endPoint.x;
        const endY = path.endPoint.y;
        const width = Math.abs(endX - startX);
        const height = Math.abs(endY - startY);
        const minX = Math.min(startX, endX);
        const minY = Math.min(startY, endY);

        switch (path.shapeType) {
          case 'line':
            ctx.moveTo(startX, startY);
            ctx.lineTo(endX, endY);
            break;
          case 'curve':
            ctx.moveTo(startX, startY);
            const cpX = (startX + endX) / 2;
            const cpY = Math.min(startY, endY) - Math.abs(endY - startY) / 2;
            ctx.quadraticCurveTo(cpX, cpY, endX, endY);
            break;
          case 'rectangle':
            ctx.rect(minX, minY, width, height);
            break;
          case 'circle':
            const radius = Math.max(width, height) / 2;
            const centerX = (startX + endX) / 2;
            const centerY = (startY + endY) / 2;
            ctx.arc(centerX, centerY, radius, 0, 2 * Math.PI);
            break;
          case 'rounded-rect':
            const cornerRadius = Math.min(width, height) / 4;
            ctx.roundRect(minX, minY, width, height, cornerRadius);
            break;
        }
      } else if (path.points.length >= 2) {
        // 自由绘制
        ctx.moveTo(path.points[0].x, path.points[0].y);
        for (let i = 1; i < path.points.length; i++) {
          ctx.lineTo(path.points[i].x, path.points[i].y);
        }
      }

      ctx.stroke();
      ctx.restore();
    });

    textElements.forEach(textElement => {
      ctx.save();
      ctx.globalAlpha = textElement.opacity / 100;

      // Apply text stroke if enabled
      if (textElement.stroke.enabled) {
        ctx.strokeStyle = textElement.stroke.color;
        ctx.lineWidth = textElement.stroke.width;
        ctx.strokeText(textElement.text, textElement.x, textElement.y);
      }

      ctx.fillStyle = textElement.color;
      ctx.font = `${textElement.bold ? 'bold ' : ''}${textElement.italic ? 'italic ' : ''}${textElement.fontSize}px ${textElement.fontFamily}`;

      const lines = textElement.text.split('\n');
      lines.forEach((line, index) => {
        const y = textElement.y + (index * textElement.fontSize * 1.2);

        // Handle text alignment
        let x = textElement.x;
        if (textElement.alignment === 'center') {
          const textWidth = ctx.measureText(line).width;
          x = textElement.x - textWidth / 2;
        } else if (textElement.alignment === 'right') {
          const textWidth = ctx.measureText(line).width;
          x = textElement.x - textWidth;
        }

        ctx.fillText(line, x, y);

        if (textElement.underline) {
          const textWidth = ctx.measureText(line).width;
          ctx.beginPath();
          ctx.moveTo(x, y + 2);
          ctx.lineTo(x + textWidth, y + 2);
          ctx.strokeStyle = textElement.color;
          ctx.lineWidth = 1;
          ctx.stroke();
        }
      });

      // Draw selection outline if selected
      if (selectedTextId === textElement.id) {
        const metrics = ctx.measureText(textElement.text);
        ctx.strokeStyle = '#007bff';
        ctx.lineWidth = 2;
        ctx.setLineDash([5, 5]);
        ctx.strokeRect(textElement.x - 5, textElement.y - textElement.fontSize - 5,
          metrics.width + 10, textElement.fontSize + 10);
        ctx.setLineDash([]);
      }

      ctx.restore();
    });
  }, [isLoaded, transform, filter, textElements, drawingPaths, selectedTextId, applyFilters, applyAdvancedFilters, applyVignette]);

  useEffect(() => {
    drawImage();
  }, [drawImage]);

  const getCursor = () => {
    if (cropMode) return 'crosshair';
    if (tool === 'draw') return 'crosshair';
    if (tool === 'text' && selectedTextId) return 'move';
    if (tool === 'text') return 'text';
    return 'default';
  };

  return (
    <div className="canvas-container" style={{ backgroundColor: theme === 'light' ? 'rgba(255, 255, 255, .5)' : 'rgba(0, 0, 0, .5)' }}>
      <canvas
        ref={canvasRef}
        width={width}
        height={height}
        onClick={onCanvasClick}
        onMouseDown={cropMode ? (e) => onCropMouseDown(e) : onMouseDown}
        onMouseMove={cropMode ? onCropMouseMove : onMouseMove}
        onMouseUp={cropMode ? onCropMouseUp : onMouseUp}
        onMouseLeave={cropMode ? onCropMouseUp : onMouseUp}
        style={{ cursor: getCursor() }}
      />

      {currentPath && (
        <svg className="drawing-overlay" width={width} height={height}>
          <path
            d={`M ${currentPath.points.map(p => `${p.x},${p.y}`).join(' L ')}`}
            stroke={currentPath.color}
            strokeWidth={currentPath.width}
            fill="none"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      )}
    </div>
  );
};

export default Canvas;