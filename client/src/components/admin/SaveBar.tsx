import React from 'react';

/** Save button strip that stays in view at the bottom of the page. Use it as the last part of a page. */
export const SaveBar: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <>
    <div aria-hidden className="h-4 sm:h-6 mt-auto shrink-0" />
    <div className="sticky bottom-0 z-20 -mx-4 sm:-mx-6 lg:-mx-8 -mb-4 sm:-mb-6 lg:-mb-8 px-4 sm:px-6 lg:px-8 py-3 flex items-center justify-end gap-2 bg-white border-t border-slate-200">
      {children}
    </div>
  </>
);

export default SaveBar;
