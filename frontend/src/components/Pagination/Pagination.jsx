import React from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import './Pagination.css';

export const Pagination = ({
  currentPage = 1,
  totalItems = 0,
  pageSize = 10,
  onPageChange,
  itemLabel = 'records',
  showSummary = true,
  className = ''
}) => {
  if (totalItems === 0) return null;

  const totalPages = Math.max(1, Math.ceil(totalItems / pageSize));
  const current = Math.min(Math.max(1, currentPage), totalPages);

  const startItem = (current - 1) * pageSize + 1;
  const endItem = Math.min(current * pageSize, totalItems);

  // Generate page numbers with ellipsis
  const getPageNumbers = () => {
    const pages = [];
    if (totalPages <= 7) {
      for (let i = 1; i <= totalPages; i++) pages.push(i);
    } else {
      pages.push(1);
      if (current > 3) pages.push('...');

      const start = Math.max(2, current - 1);
      const end = Math.min(totalPages - 1, current + 1);

      for (let i = start; i <= end; i++) {
        if (!pages.includes(i)) pages.push(i);
      }

      if (current < totalPages - 2) pages.push('...');
      if (!pages.includes(totalPages)) pages.push(totalPages);
    }
    return pages;
  };

  const handlePageClick = (page) => {
    if (page !== current && page >= 1 && page <= totalPages && typeof onPageChange === 'function') {
      onPageChange(page);
    }
  };

  return (
    <div className={`talfyn-pagination ${className}`}>
      {showSummary && (
        <div className="pagination-summary">
          Showing <span className="pagination-bold">{startItem}</span> to{' '}
          <span className="pagination-bold">{endItem}</span> of{' '}
          <span className="pagination-bold">{totalItems}</span> {itemLabel}
        </div>
      )}

      {totalPages > 1 && (
        <div className="pagination-controls">
          <button
            type="button"
            className="pagination-btn pagination-prev"
            onClick={() => handlePageClick(current - 1)}
            disabled={current === 1}
            aria-label="Previous page"
          >
            <ChevronLeft size={15} />
            <span>Prev</span>
          </button>

          <div className="pagination-pages">
            {getPageNumbers().map((page, index) => {
              if (page === '...') {
                return (
                  <span key={`ellipsis-${index}`} className="pagination-ellipsis">
                    …
                  </span>
                );
              }
              const isActive = page === current;
              return (
                <button
                  key={page}
                  type="button"
                  className={`pagination-page-btn ${isActive ? 'active' : ''}`}
                  onClick={() => handlePageClick(page)}
                  aria-current={isActive ? 'page' : undefined}
                >
                  {page}
                </button>
              );
            })}
          </div>

          <button
            type="button"
            className="pagination-btn pagination-next"
            onClick={() => handlePageClick(current + 1)}
            disabled={current === totalPages}
            aria-label="Next page"
          >
            <span>Next</span>
            <ChevronRight size={15} />
          </button>
        </div>
      )}
    </div>
  );
};

