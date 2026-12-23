import Link from 'next/link';
import { notFound } from 'next/navigation';

import { currentEditor } from '../editor';
import { Inbox } from './Inbox';

export const metadata = {
  title: 'Orbiter editor inbox',
  robots: { index: false, follow: false },
};
export default async function InboxPage() {
  const editor = await currentEditor();
  if (!editor) notFound();
  return (
    <section className='mx-auto max-w-4xl'>
      <Link href='/orbiter' className='text-sm hover:underline'>
        ← Orbiter
      </Link>
      <h1 className='mt-4 text-3xl font-bold tracking-tight'>Editor inbox</h1>
      <p className='mb-6 mt-2 text-sm leading-6'>
        Sources are private. Check the evidence, attribution and reuse rights
        before linking your published Monkeys article. Removing a link leaves
        the article intact.
      </p>
      <Inbox key={editor} editor={editor} />
    </section>
  );
}
