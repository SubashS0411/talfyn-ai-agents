import React from 'react';
import './Table.css';

export const Table = ({ columns, data, onRowClick }) => {
  return (
    <div className="table-container">
      <table className="talfyn-table">
        <thead>
          <tr>
            {columns.map((col, index) => (
              <th 
                key={index} 
                style={{ 
                  width: col.width, 
                  minWidth: col.minWidth, 
                  textAlign: col.align || 'left',
                  ...col.headerStyle 
                }}
                className={col.className}
              >
                {col.header}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {data.length === 0 ? (
            <tr>
              <td colSpan={columns.length} className="table-empty-state">
                No records found.
              </td>
            </tr>
          ) : (
            data.map((row, rowIndex) => (
              <tr 
                key={rowIndex} 
                onClick={() => onRowClick && onRowClick(row)}
                className={onRowClick ? 'clickable-row' : ''}
              >
                {columns.map((col, colIndex) => (
                  <td 
                    key={colIndex}
                    style={{ 
                      width: col.width, 
                      minWidth: col.minWidth, 
                      textAlign: col.align || 'left',
                      ...col.cellStyle 
                    }}
                    className={col.className}
                  >
                    {col.accessor ? row[col.accessor] : col.render(row)}
                  </td>
                ))}
              </tr>
            ))
          )}
        </tbody>
      </table>
    </div>
  );
};
