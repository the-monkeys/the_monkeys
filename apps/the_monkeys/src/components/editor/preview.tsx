import React, { FC, useEffect, useRef, useState } from 'react';

import { editorConfig } from '@/config/editor/monkeys_editor_readonly.config';
import { applyArticleAnnotations } from '@/lib/articleAnnotations';
import MonkeysEditor, { OutputData } from '@themonkeys/monkeys-editor';

export type EditorProps = {
  data?: OutputData;
  fallback?: React.ReactNode;
};

const Editor: FC<EditorProps> = ({ data, fallback }) => {
  const editorInstance = useRef<MonkeysEditor | null>(null);

  const [ready, setReady] = useState(false);
  const mounted = useRef(false);

  useEffect(() => {
    mounted.current = true;
    if (!editorInstance.current) {
      const instance = new MonkeysEditor({
        ...editorConfig,
        data: data,
        onReady: () => {
          if (editorInstance.current !== instance) return;
          if (!mounted.current) {
            try {
              instance.destroy?.();
            } catch (err) {
              console.warn('preview editor destroy failed', err);
            }
            editorInstance.current = null;
            return;
          }
          setReady(true);
          const holder = document.getElementById(editorConfig.holder as string);
          if (holder && data?.blocks)
            applyArticleAnnotations(holder, data.blocks);
        },
      });
      editorInstance.current = instance;
    }

    return () => {
      mounted.current = false;
      if (editorInstance.current && editorInstance.current.destroy) {
        try {
          editorInstance.current.destroy();
        } catch (err) {
          console.warn('preview editor destroy failed', err);
        }
        editorInstance.current = null;
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const pending = !ready && !!fallback;
  return (
    <>
      {pending && fallback}
      <div
        className={
          pending
            ? 'mx-auto px-4 break-words'
            : 'mx-auto px-4 -mt-[30px] break-words'
        }
        style={
          pending
            ? { height: 0, overflow: 'hidden', visibility: 'hidden' }
            : undefined
        }
        id='monkeys_editor_editor-container'
      ></div>
    </>
  );
};

export default Editor;
