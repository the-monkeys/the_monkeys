export function StudioQuestions({
  faqs,
}: {
  faqs: { question: string; answer: string }[];
}) {
  return (
    <section className='mt-9 border-t border-current/15 pt-6'>
      <h2 className='font-newsreader text-2xl'>Common questions</h2>
      <div className='mt-4 grid gap-5 text-sm lg:grid-cols-3'>
        {faqs.map(({ question, answer }) => (
          <div key={question}>
            <h3 className='font-semibold'>{question}</h3>
            <p className='mt-1 leading-relaxed opacity-80'>{answer}</p>
          </div>
        ))}
      </div>
    </section>
  );
}
