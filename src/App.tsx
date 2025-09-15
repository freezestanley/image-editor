import React, { useState, useEffect } from 'react';
import ImageEditor from './components/ImageEditor';
import './theme.css';
import './App.css';

function App() {
  const [selectedImage, setSelectedImage] = useState<string>('');
  const [theme, setTheme] = useState<string>('light');

  // 设置默认主题为白色主题
  useEffect(() => {
    document.body.setAttribute('data-theme', theme);
  }, [theme]);

  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onload = (event) => {
        setSelectedImage(event.target?.result as string);
      };
      reader.readAsDataURL(file);
    }
  };

  const handleSave = (imageData: string) => {
    console.log('Image saved:', imageData);
    alert('图片已保存！');
  };

  const sampleImages = [
    'https://picsum.photos/800/600?random=1',
    'https://picsum.photos/800/600?random=2',
    'https://picsum.photos/800/600?random=3'
  ];

  const toggleTheme = () => {
    setTheme(prevTheme => prevTheme === 'light' ? 'dark' : 'light');
  };

  return (
    <div className="App">
      {!selectedImage ? (
        <div className="image-selector">
          <h1>图片编辑器</h1>
          <div className="upload-section">
            <h2>上传图片</h2>
            <input 
              type="file" 
              accept="image/*" 
              onChange={handleImageUpload}
              className="file-input"
            />
            <p>或选择示例图片：</p>
            <div className="sample-images">
              {sampleImages.map((src, index) => (
                <img
                  key={index}
                  src={src}
                  alt={`Sample ${index + 1}`}
                  className="sample-image"
                  onClick={() => setSelectedImage(src)}
                />
              ))}
            </div>
          </div>
        </div>
      ) : (
        <>
          <div className="header-controls">
            <button 
              onClick={() => setSelectedImage('')}
              className="back-button"
            >
              ← 返回选择图片
            </button>
            <h1>图片编辑器</h1>
          </div>
          <ImageEditor
            imageSrc={selectedImage}
            width={800}
            height={600}
            onSave={handleSave}
            theme={theme}
            onThemeChange={setTheme}
          />
        </>
      )}
    </div>
  );
}

export default App;
