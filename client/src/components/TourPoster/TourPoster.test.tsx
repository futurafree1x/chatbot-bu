import type { TopicArea } from '@hendrix/shared';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { TourPoster, type TourPosterProps } from './TourPoster';

const AREAS: TopicArea[] = [
  { id: 'life-story', label: 'Life story', tracked: true },
  { id: 'famous-gigs', label: 'Famous gigs', tracked: true },
  { id: 'guitars-technique', label: 'Guitars and technique', tracked: true },
  { id: 'music-albums', label: 'Music and albums', tracked: true },
];
const ALL = new Set(AREAS.map((area) => area.id));

function renderPoster(props: Partial<TourPosterProps> = {}) {
  const onPick = vi.fn();
  render(
    <TourPoster
      areas={AREAS}
      explored={new Set()}
      withQuestions={ALL}
      onPick={onPick}
      {...props}
    />,
  );
  return { onPick };
}

describe('TourPoster (FR 7.2, FR 7.3)', () => {
  it('lists the four topics as the setlist, none explored at first', () => {
    renderPoster();
    expect(
      screen.getByRole('heading', { name: 'Jimi Hendrix: the Talk Tour' }),
    ).toBeInTheDocument();
    const list = screen.getByRole('list', { name: 'Topics' });
    expect(list.querySelectorAll('button')).toHaveLength(4);
    expect(screen.getByRole('button', { name: 'Life story, not explored yet' })).toBeVisible();
    expect(screen.getByRole('status')).toHaveTextContent('0 of 4 topics explored.');
  });

  it('lights up the explored topics', () => {
    renderPoster({ explored: new Set(['famous-gigs']) });
    const gigs = screen.getByRole('button', { name: 'Famous gigs, explored' });
    expect(gigs).toHaveAttribute('data-played', 'true');
    expect(gigs).toHaveTextContent(/^Famous gigs$/);
    expect(screen.getByRole('status')).toHaveTextContent('1 of 4 topics explored.');
  });

  it('hands over the picked topic, saying whether it was a finger', async () => {
    const { onPick } = renderPoster();
    await userEvent.click(screen.getByRole('button', { name: /^Guitars and technique/ }));
    expect(onPick).toHaveBeenCalledExactlyOnceWith('guitars-technique', false);

    await userEvent.pointer({
      keys: '[TouchA]',
      target: screen.getByRole('button', { name: /^Life story/ }),
    });
    expect(onPick).toHaveBeenLastCalledWith('life-story', true);
  });

  it("can't pick a topic with no suggested questions left", async () => {
    const { onPick } = renderPoster({ withQuestions: new Set(['life-story']) });
    const gigs = screen.getByRole('button', { name: /^Famous gigs/ });
    expect(gigs).toHaveAttribute('aria-disabled', 'true');
    await userEvent.click(gigs);
    expect(onPick).not.toHaveBeenCalled();
  });

  it('says so once every topic is explored', () => {
    renderPoster({ explored: ALL });
    expect(screen.getAllByRole('button', { name: /, explored$/ })).toHaveLength(4);
    expect(screen.getByRole('status')).toHaveTextContent('All 4 topics explored.');
  });

  it('describes the poster picture for screen readers', () => {
    renderPoster();
    expect(
      screen.getByRole('img', { name: /^Gig poster: 'Jimi Hendrix, The Talk Tour'/ }),
    ).toBeVisible();
  });
});
