import { useState, useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { llmService } from '../services/llm';
import { useStore } from '../store/useStore';
import { Loader2, X } from 'lucide-react';

interface TranslatePopupProps {
  context: string;
}

export function TranslatePopup({ context }: TranslatePopupProps) {
  const [selection, setSelection] = useState<{ 
    text: string; 
    x: number; 
    y: number; 
    isAbove: boolean;
    xOffset: number;
    arrowOffset: number;
  } | null>(null);
  const [translation, setTranslation] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const { targetLanguage } = useStore();
  const popupRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleMouseUp = (e: MouseEvent) => {
      // Don't process if clicking inside the popup
      if (popupRef.current && popupRef.current.contains(e.target as Node)) {
        return;
      }

      const activeSelection = window.getSelection();
      if (!activeSelection || activeSelection.isCollapsed) {
        setSelection(null);
        return;
      }
      
      const text = activeSelection.toString().trim();
      if (text.length > 0 && text.length < 100) {
        const range = activeSelection.getRangeAt(0);
        const rect = range.getBoundingClientRect();
        
        // Skip invalid bounding rects
        if (rect.width === 0 && rect.height === 0) return;
        
        setSelection(prev => {
          if (prev && prev.text === text) return prev;
          setTranslation(null);
          
          const POPUP_WIDTH = 288; // w-72 = 288px
          const POPUP_HALF = POPUP_WIDTH / 2;
          
          // Absolute center relative to the document
          const centerX = rect.left + window.scrollX + (rect.width / 2);
          const viewportCenterX = rect.left + (rect.width / 2);
          
          let xOffset = 0;
          const PADDING = 16;
          
          // Ensure popup doesn't overflow horizontally
          if (viewportCenterX - POPUP_HALF < PADDING) {
            xOffset = PADDING - (viewportCenterX - POPUP_HALF);
          } else if (viewportCenterX + POPUP_HALF > window.innerWidth - PADDING) {
            xOffset = (window.innerWidth - PADDING) - (viewportCenterX + POPUP_HALF);
          }
          
          const spaceBelow = window.innerHeight - rect.bottom;
          const isAbove = spaceBelow < 250 && rect.top > 250;
          
          return {
            text,
            x: centerX,
            y: isAbove ? rect.top + window.scrollY - 10 : rect.bottom + window.scrollY + 10,
            isAbove,
            xOffset,
            arrowOffset: -xOffset
          };
        });
      }
    };

    document.addEventListener('mouseup', handleMouseUp);
    
    // Hide popup on scroll to avoid floating issues
    const handleScroll = () => {
      setSelection(null);
    };
    window.addEventListener('scroll', handleScroll, { passive: true });
    
    return () => {
      document.removeEventListener('mouseup', handleMouseUp);
      window.removeEventListener('scroll', handleScroll);
    };
  }, []);

  useEffect(() => {
    let isMounted = true;
    const translateSelection = async () => {
      if (!selection || translation) return;
      setIsLoading(true);
      try {
        const stream = llmService.streamWordDefinition(selection.text, context, targetLanguage);
        for await (const chunk of stream) {
          if (isMounted) {
            setTranslation(chunk);
            setIsLoading(false); 
          }
        }
      } catch (error) {
        if (isMounted) {
          setTranslation('Failed to translate.');
        }
      } finally {
        if (isMounted) {
          setIsLoading(false);
        }
      }
    };

    translateSelection();
    return () => {
      isMounted = false;
    };
  }, [selection?.text, context, targetLanguage]);

  if (!selection) return null;

  return createPortal(
    <div 
      ref={popupRef}
      className="absolute z-[9999] bg-white rounded-xl shadow-[0_10px_40px_-10px_rgba(0,0,0,0.3)] border border-gray-200 p-4 w-72"
      style={{ 
        left: selection.x, 
        top: selection.y,
        transform: `translate(calc(-50% + ${selection.xOffset}px), ${selection.isAbove ? '-100%' : '0'})`
      }}
      onMouseUp={(e) => e.stopPropagation()}
      onMouseDown={(e) => e.stopPropagation()}
    >
      {/* Arrow indicator */}
      <div 
        className={`absolute w-3 h-3 bg-white border-gray-200 pointer-events-none ${
          selection.isAbove 
            ? 'bottom-[-6px] border-b border-r' 
            : 'top-[-6px] border-t border-l'
        }`}
        style={{
          left: `calc(50% + ${selection.arrowOffset}px)`,
          marginLeft: '-6px',
          transform: 'rotate(45deg)'
        }}
      />
      
      <div className="flex justify-between items-start mb-2 relative z-10">
        <h4 className="font-semibold text-gray-900 pr-4 break-words leading-tight">"{selection.text}"</h4>
        <button 
          onClick={() => setSelection(null)}
          className="text-gray-400 hover:text-gray-600 rounded-full hover:bg-gray-100 p-1 flex-shrink-0 transition-colors"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {isLoading && (
        <div className="flex items-center justify-center py-4 relative z-10">
          <Loader2 className="w-5 h-5 text-blue-600 animate-spin" />
        </div>
      )}

      {translation && (
        <div className="text-sm text-gray-700 whitespace-pre-wrap max-h-[60vh] overflow-y-auto [&::-webkit-scrollbar]:w-[6px] [&::-webkit-scrollbar-track]:bg-transparent [&::-webkit-scrollbar-thumb]:bg-slate-300 [&::-webkit-scrollbar-thumb]:rounded-full relative z-10 font-medium leading-relaxed">
          {translation}
        </div>
      )}
    </div>,
    document.body
  );
}
