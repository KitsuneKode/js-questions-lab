'use client';

import dynamic from 'next/dynamic';
import { type ComponentProps, createContext, type ReactNode, useContext } from 'react';

const QuestionPreview = createContext<ReactNode>(null);

function LoadingPreview() {
  return useContext(QuestionPreview);
}

const InteractiveIDE = dynamic(
  () => import('./question-ide-client').then((module) => module.QuestionIDEClient),
  { ssr: false, loading: LoadingPreview },
);

export function QuestionIDEDynamic(props: ComponentProps<typeof InteractiveIDE>) {
  const preview = (
    <div className="overflow-auto p-6 md:w-2/5">
      {props.breadcrumbs}
      <h1 className="my-5 font-display text-2xl">{props.question.title}</h1>
      {props.source && (
        <div className="h-72 overflow-hidden rounded-xl bg-[#1e1e1e] md:h-[22rem]">
          {props.source}
        </div>
      )}
    </div>
  );
  return (
    <QuestionPreview.Provider value={preview}>
      <InteractiveIDE {...props} />
    </QuestionPreview.Provider>
  );
}
