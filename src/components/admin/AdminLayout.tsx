'use client';

import { useState } from 'react';
import AdminSidebar from './AdminSidebar';
import AdminContent from './AdminContent';
import AdminPopover from './AdminPopover';
import { WebCommandName, CommandResponse } from '@/lib/actions';

interface LayoutProps {
  initialCommand?: WebCommandName;
  initialData?: CommandResponse;
  initialError?: string;
}

export default function AdminLayout({ initialCommand, initialData, initialError }: LayoutProps) {
  const [selectedCommand, setSelectedCommand] = useState<WebCommandName | 'botIntegration' | null>(initialCommand || null);
  const [selectedRow, setSelectedRow] = useState<unknown>(null);
  const [showPopover, setShowPopover] = useState(false);

  const handleRowClick = (row: unknown) => {
    setSelectedRow(row);
    setShowPopover(true);
  };

  const handleClosePopover = () => {
    setShowPopover(false);
    setTimeout(() => setSelectedRow(null), 300); // Wait for animation
  };

  // Determine document type for the popover
  // For pipeline, always use 'db' since it shows DB documents with chunks
  const documentType = selectedCommand === 'pipeline' || selectedCommand === 'listDb' ? 'db' : 'outline';

  return (
    <div className="flex h-screen w-screen bg-[#09090b] text-white">
      {/* Left Sidebar */}
      <AdminSidebar 
        selectedCommand={selectedCommand} 
        onSelectCommand={setSelectedCommand}
      />
      <AdminContent 
        selectedCommand={selectedCommand}
        initialData={initialData}
        initialError={initialError}
        onRowClick={handleRowClick}
      />
      {showPopover && selectedRow ? (
        <AdminPopover 
          data={selectedRow}
          onClose={handleClosePopover}
          documentType={documentType}
        />
      ) : null}
    </div>
  );
}
