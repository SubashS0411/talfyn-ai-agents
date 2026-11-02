import React from 'react';
import './Button.css';

export const Button = ({ children, variant = 'primary', fullWidth, type = 'button', onClick, disabled, className = '', ...props }) => {
  const classes = `btn btn-${variant} ${fullWidth ? 'btn-full' : ''} ${className}`;
  return (
    <button type={type} className={classes} onClick={onClick} disabled={disabled} {...props}>
      {children}
    </button>
  );
};
