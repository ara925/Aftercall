import React, { useCallback, useEffect, useRef, useState } from 'react';
import { $getRoot, $getSelection, $isRangeSelection } from 'lexical';
import { LexicalComposer } from '@lexical/react/LexicalComposer';
import { PlainTextPlugin } from '@lexical/react/LexicalPlainTextPlugin';
import { RichTextPlugin } from '@lexical/react/LexicalRichTextPlugin';
import { ContentEditable } from '@lexical/react/LexicalContentEditable';
import { HistoryPlugin } from '@lexical/react/LexicalHistoryPlugin';
import { OnChangePlugin } from '@lexical/react/LexicalOnChangePlugin';
import { useLexicalComposerContext } from '@lexical/react/LexicalComposerContext';
import { mergeRegister } from '@lexical/utils';
import { $setBlocksType } from '@lexical/selection';
import { $createHeadingNode, $createQuoteNode } from '@lexical/rich-text';
import { $createCodeNode } from '@lexical/code';
import { INSERT_ORDERED_LIST_COMMAND, INSERT_UNORDERED_LIST_COMMAND } from '@lexical/list';
import { FORMAT_TEXT_COMMAND, SELECTION_CHANGE_COMMAND } from 'lexical';
import {
  CodeBracketIcon,
  ListBulletIcon,
  ChatBubbleBottomCenterTextIcon
} from '@heroicons/react/24/outline';

// Custom icons for formatting
const BoldIcon = ({ className }: { className?: string }) => (
  <svg className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor">
    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 4h8a4 4 0 0 1 4 4 4 4 0 0 1-4 4H6z" />
    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 12h9a4 4 0 0 1 4 4 4 4 0 0 1-4 4H6z" />
  </svg>
);

const ItalicIcon = ({ className }: { className?: string }) => (
  <svg className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor">
    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 4h4m-4 16h4m-1-16l-2 16" />
  </svg>
);

const UnderlineIcon = ({ className }: { className?: string }) => (
  <svg className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor">
    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 4v8a4 4 0 0 0 8 0V4m-8 16h8" />
  </svg>
);

const NumberedListIcon = ({ className }: { className?: string }) => (
  <svg className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor">
    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5h12M9 12h12M9 19h12M2 5l1 1 1-1M2 12l1 1 1-1M2 19l1 1 1-1" />
  </svg>
);

interface RichTextEditorProps {
  placeholder?: string;
  value?: string;
  onChange?: (value: string) => void;
  onSubmit?: () => void;
  className?: string;
}

const theme = {
  text: {
    bold: 'font-bold',
    italic: 'italic',
    underline: 'underline',
    code: 'bg-gray-100 px-1 py-0.5 rounded text-sm font-mono'
  },
  paragraph: 'mb-2',
  quote: 'border-l-4 border-gray-300 pl-4 italic text-gray-600',
  heading: {
    h1: 'text-2xl font-bold mb-2',
    h2: 'text-xl font-bold mb-2',
    h3: 'text-lg font-bold mb-2'
  },
  list: {
    nested: {
      listitem: 'list-none'
    },
    ol: 'list-decimal list-inside',
    ul: 'list-disc list-inside',
    listitem: 'mb-1'
  },
  code: 'bg-gray-100 p-2 rounded font-mono text-sm block'
};

function ToolbarPlugin() {
  const [editor] = useLexicalComposerContext();
  const [isBold, setIsBold] = useState(false);
  const [isItalic, setIsItalic] = useState(false);
  const [isUnderline, setIsUnderline] = useState(false);
  const [isCode, setIsCode] = useState(false);

  const updateToolbar = useCallback(() => {
    const selection = $getSelection();
    if ($isRangeSelection(selection)) {
      setIsBold(selection.hasFormat('bold'));
      setIsItalic(selection.hasFormat('italic'));
      setIsUnderline(selection.hasFormat('underline'));
      setIsCode(selection.hasFormat('code'));
    }
  }, []);

  useEffect(() => {
    return mergeRegister(
      editor.registerUpdateListener(({ editorState }) => {
        editorState.read(() => {
          updateToolbar();
        });
      }),
      editor.registerCommand(
        SELECTION_CHANGE_COMMAND,
        () => {
          updateToolbar();
          return false;
        },
        1
      )
    );
  }, [editor, updateToolbar]);

  const formatText = (format: string) => {
    editor.dispatchCommand(FORMAT_TEXT_COMMAND, format);
  };

  const insertList = (listType: 'bullet' | 'number') => {
    if (listType === 'bullet') {
      editor.dispatchCommand(INSERT_UNORDERED_LIST_COMMAND, undefined);
    } else {
      editor.dispatchCommand(INSERT_ORDERED_LIST_COMMAND, undefined);
    }
  };

  const formatBlock = (blockType: string) => {
    editor.update(() => {
      const selection = $getSelection();
      if ($isRangeSelection(selection)) {
        if (blockType === 'quote') {
          $setBlocksType(selection, () => $createQuoteNode());
        } else if (blockType === 'code') {
          $setBlocksType(selection, () => $createCodeNode());
        } else if (blockType.startsWith('h')) {
          $setBlocksType(selection, () => $createHeadingNode(blockType as 'h1' | 'h2' | 'h3'));
        }
      }
    });
  };

  return (
    <div className="flex items-center space-x-1 p-2 border-b border-gray-200 bg-gray-50">
      <button
        type="button"
        onClick={() => formatText('bold')}
        className={`p-1.5 rounded hover:bg-gray-200 ${
          isBold ? 'bg-gray-300' : ''
        }`}
        title="Bold"
      >
        <BoldIcon className="h-4 w-4" />
      </button>
      
      <button
        type="button"
        onClick={() => formatText('italic')}
        className={`p-1.5 rounded hover:bg-gray-200 ${
          isItalic ? 'bg-gray-300' : ''
        }`}
        title="Italic"
      >
        <ItalicIcon className="h-4 w-4" />
      </button>
      
      <button
        type="button"
        onClick={() => formatText('underline')}
        className={`p-1.5 rounded hover:bg-gray-200 ${
          isUnderline ? 'bg-gray-300' : ''
        }`}
        title="Underline"
      >
        <UnderlineIcon className="h-4 w-4" />
      </button>
      
      <button
        type="button"
        onClick={() => formatText('code')}
        className={`p-1.5 rounded hover:bg-gray-200 ${
          isCode ? 'bg-gray-300' : ''
        }`}
        title="Inline Code"
      >
        <CodeBracketIcon className="h-4 w-4" />
      </button>
      
      <div className="w-px h-6 bg-gray-300 mx-1" />
      
      <button
        type="button"
        onClick={() => insertList('bullet')}
        className="p-1.5 rounded hover:bg-gray-200"
        title="Bullet List"
      >
        <ListBulletIcon className="h-4 w-4" />
      </button>
      
      <button
        type="button"
        onClick={() => insertList('number')}
        className="p-1.5 rounded hover:bg-gray-200"
        title="Numbered List"
      >
        <NumberedListIcon className="h-4 w-4" />
      </button>
      
      <button
        type="button"
        onClick={() => formatBlock('quote')}
        className="p-1.5 rounded hover:bg-gray-200"
        title="Quote"
      >
        <ChatBubbleBottomCenterTextIcon className="h-4 w-4" />
      </button>
    </div>
  );
}

function OnSubmitPlugin({ onSubmit }: { onSubmit?: () => void }) {
  const [editor] = useLexicalComposerContext();

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Enter' && !event.shiftKey && onSubmit) {
        event.preventDefault();
        onSubmit();
      }
    };

    return editor.registerRootListener((rootElement, prevRootElement) => {
      if (prevRootElement !== null) {
        prevRootElement.removeEventListener('keydown', handleKeyDown);
      }
      if (rootElement !== null) {
        rootElement.addEventListener('keydown', handleKeyDown);
      }
    });
  }, [editor, onSubmit]);

  return null;
}

export default function RichTextEditor({
  placeholder = 'Type a message...',
  value,
  onChange,
  onSubmit,
  className = ''
}: RichTextEditorProps) {
  const initialConfig = {
    namespace: 'RichTextEditor',
    theme,
    onError: (error: Error) => {
      console.error('Lexical error:', error);
    },
    nodes: []
  };

  const handleChange = useCallback(
    (editorState: any) => {
      editorState.read(() => {
        const root = $getRoot();
        const textContent = root.getTextContent();
        onChange?.(textContent);
      });
    },
    [onChange]
  );

  return (
    <div className={`border border-gray-300 rounded-lg overflow-hidden ${className}`}>
      <LexicalComposer initialConfig={initialConfig}>
        <ToolbarPlugin />
        <div className="relative">
          <RichTextPlugin
            contentEditable={
              <ContentEditable className="min-h-[100px] p-3 focus:outline-none resize-none" />
            }
            placeholder={
              <div className="absolute top-3 left-3 text-gray-400 pointer-events-none">
                {placeholder}
              </div>
            }
            ErrorBoundary={({ children }) => <div>{children}</div>}
          />
        </div>
        <OnChangePlugin onChange={handleChange} />
        <HistoryPlugin />
        <OnSubmitPlugin onSubmit={onSubmit} />
      </LexicalComposer>
    </div>
  );
}