import React, { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip';
import { AddFolderIcon, AddLinkIcon } from './icons/CustomAddIcons';
import { Plus, X } from 'lucide-react';
import { cn } from '@/lib/utils';

interface FloatingActionButtonProps {
  onCreateFolder: () => void;
  onCreateLink: () => void;
  className?: string;
}

export const FloatingActionButton: React.FC<FloatingActionButtonProps> = ({
  onCreateFolder,
  onCreateLink,
  className
}) => {
  const [isExpanded, setIsExpanded] = useState(false);

  const toggleExpanded = () => setIsExpanded(!isExpanded);

  return (
    <TooltipProvider>
      <div className={cn("fixed bottom-6 right-6 z-50", className)}>
        {/* Action buttons - appear when expanded */}
        <div aria-hidden={!isExpanded} className={cn(
          "flex flex-col gap-3 mb-4 transition-all duration-300 ease-bounce",
          isExpanded ? "opacity-100 scale-100 translate-y-0" : "opacity-0 scale-75 translate-y-4 pointer-events-none"
        )}>
          {/* Add Folder Button */}
          <Tooltip>
            <TooltipTrigger asChild>
              <Button
                size="icon"
                variant="secondary"
                aria-label="Add folder"
                tabIndex={isExpanded ? 0 : -1}
                onClick={() => {
                  onCreateFolder();
                  setIsExpanded(false);
                }}
                className="h-12 w-12 shadow-elevation-2 bg-surface hover:bg-surface-variant border border-outline-variant"
              >
                <AddFolderIcon size={20} className="text-primary" />
              </Button>
            </TooltipTrigger>
            <TooltipContent side="left">
              <p>Add New Folder</p>
            </TooltipContent>
          </Tooltip>

          {/* Add Link Button */}
          <Tooltip>
            <TooltipTrigger asChild>
              <Button
                size="icon"
                variant="secondary"
                aria-label="Add link"
                tabIndex={isExpanded ? 0 : -1}
                onClick={() => {
                  onCreateLink();
                  setIsExpanded(false);
                }}
                className="h-12 w-12 shadow-elevation-2 bg-surface hover:bg-surface-variant border border-outline-variant"
              >
                <AddLinkIcon size={20} className="text-accent" />
              </Button>
            </TooltipTrigger>
            <TooltipContent side="left">
              <p>Add New Link</p>
            </TooltipContent>
          </Tooltip>
        </div>

        {/* Main FAB */}
        <Tooltip>
          <TooltipTrigger asChild>
            <Button
              size="icon"
              aria-label={isExpanded ? "Close add menu" : "Add items"}
              aria-expanded={isExpanded}
              onClick={toggleExpanded}
              className={cn(
                "h-14 w-14 rounded-full shadow-elevation-3 bg-gradient-primary hover:bg-primary-hover transition-all duration-300 ease-bounce",
                isExpanded && "rotate-45"
              )}
            >
              {isExpanded ? (
                <X size={24} className="text-primary-foreground" />
              ) : (
                <Plus size={24} className="text-primary-foreground" />
              )}
            </Button>
          </TooltipTrigger>
          <TooltipContent side="left">
            <p>{isExpanded ? "Close Menu" : "Add Items"}</p>
          </TooltipContent>
        </Tooltip>
      </div>
    </TooltipProvider>
  );
};