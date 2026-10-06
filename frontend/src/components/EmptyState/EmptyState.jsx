import React from 'react';
import { Button } from '../Button/Button';
import './EmptyState.css';

export const EmptyState = ({ icon: Icon, title, description, action }) => {
  return (
    <div className="empty-state">
      {Icon && <div className="empty-state-icon"><Icon size={32} /></div>}
      <h3 className="empty-state-title">{title}</h3>
      <p className="empty-state-description">{description}</p>
      {action && (
        <div className="empty-state-action">
          {React.isValidElement(action) ? action : (
            <Button onClick={action.onClick}>{action.label}</Button>
          )}
        </div>
      )}
    </div>
  );
};
