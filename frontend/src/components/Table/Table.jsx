import React, { useState, useEffect } from 'react';
import { Pagination } from '../Pagination/Pagination';
import './Table.css';

export const Table = ({ 
  columns, 
  data = [], 
  onRowClick, 
  pageSize = 10,
  itemLabel = 'records',
  showPagination = true
}) => {
  const [currentPage, setCurrentPage] = useState(1);

  // Reset page to 1 if dataset length changes or current page exceeds total pages
  useEffect(() => {
    const totalPages = Math.max(1, Math.ceil(data.length / (pageSize || 10)));
    if (currentPage > totalPages) {
      setCurrentPage(1);
    }
  }, [data.length, pageSize, currentPage]);

  const totalItems = data.length;
  const isPaginationEnabled = showPagination && pageSize && pageSize > 0 && totalItems > 0;
  
  const displayData = isPaginationEnabled 
    ? data.slice((currentPage - 1) * pageSize, currentPage * pageSize)
    : data;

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
          {displayData.length === 0 ? (
            <tr>
              <td colSpan={columns.length} className="table-empty-state">
                No records found.
              </td>
            </tr>
          ) : (
            displayData.map((row, rowIndex) => (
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

      {isPaginationEnabled && (
        <Pagination
          currentPage={currentPage}
          totalItems={totalItems}
          pageSize={pageSize}
          onPageChange={setCurrentPage}
          itemLabel={itemLabel}
        />
      )}
    </div>
  );
};
