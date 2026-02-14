export const MatrixRain = () => (
  <div className="matrix-rain">
    {[...Array(20)].map((_, i) => (
      <div 
        key={i} 
        className="matrix-column" 
        style={{ 
          left: `${i * 5}%`, 
          animationDelay: `${Math.random() * 5}s`, 
          animationDuration: `${5 + Math.random() * 10}s` 
        }}
      >
        {[...Array(30)].map((_, j) => (
          <span key={j} style={{ animationDelay: `${j * 0.1}s` }}>
            {String.fromCharCode(0x30A0 + Math.random() * 96)}
          </span>
        ))}
      </div>
    ))}
  </div>
);

export default MatrixRain;
