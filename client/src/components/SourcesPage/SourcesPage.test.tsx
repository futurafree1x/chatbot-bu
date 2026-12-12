import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import type { ChatApi } from '../../api';
import { SourcesPage } from './SourcesPage';

const SOURCES = {
  sources: [
    {
      id: 's6',
      apa: 'Blank on Blank. (2014, August 26). *Jimi Hendrix on the Experience* [Video]. YouTube. https://www.youtube.com/watch?v=nK2lfs_uiwk',
    },
    {
      id: 's4',
      apa: 'Rock & Roll Hall of Fame. (n.d.). *Jimi Hendrix Experience*. Retrieved December 12, 2026, from https://rockhall.com/inductees/jimi-hendrix-experience/',
    },
  ],
};

/**
 * A fake API whose `getSources` the test controls.
 * @param getSources What loading the sources does.
 */
function fakeApi(getSources: ChatApi['getSources']): ChatApi {
  return { start: vi.fn(), sendMessage: vi.fn(), getSuggestions: vi.fn(), getSources };
}

describe('SourcesPage (FR 4.8)', () => {
  it('lists every source as an APA reference, with italic titles and linked web addresses', async () => {
    render(<SourcesPage api={fakeApi(() => Promise.resolve(SOURCES))} />);
    const list = await screen.findByRole('list', { name: 'References' });
    const items = within(list).getAllByRole('listitem');
    expect(items).toHaveLength(2);

    expect(items[0]).toHaveTextContent(
      'Blank on Blank. (2014, August 26). Jimi Hendrix on the Experience [Video]. YouTube.',
    );
    expect(items[0].querySelector('i')).toHaveTextContent('Jimi Hendrix on the Experience');
    expect(items[0]).not.toHaveTextContent('*');
    const link = within(items[1]).getByRole('link');
    expect(link).toHaveAttribute('href', 'https://rockhall.com/inductees/jimi-hendrix-experience/');
    expect(link).toHaveAttribute('target', '_blank');
  });

  it('says it is loading until the sources arrive', () => {
    render(<SourcesPage api={fakeApi(() => new Promise(() => {}))} />);
    expect(screen.getByRole('status')).toHaveTextContent('Loading the sources');
  });

  it('says plainly when the sources fail to load, and Retry loads them again', async () => {
    const getSources = vi
      .fn<ChatApi['getSources']>()
      .mockRejectedValueOnce(new Error('offline'))
      .mockResolvedValueOnce(SOURCES);
    render(<SourcesPage api={fakeApi(getSources)} />);

    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent("The sources couldn't be loaded");
    await userEvent.click(within(alert).getByRole('button', { name: 'Retry' }));

    expect(await screen.findByRole('list', { name: 'References' })).toBeVisible();
    expect(getSources).toHaveBeenCalledTimes(2);
  });

  it('shows markup in a reference as plain text, never as HTML (NFR-13)', async () => {
    const sources = { sources: [{ id: 'x', apa: '<img src=x onerror=alert(1)> Title.' }] };
    render(<SourcesPage api={fakeApi(() => Promise.resolve(sources))} />);
    const item = await screen.findByRole('listitem');
    expect(item).toHaveTextContent('<img src=x onerror=alert(1)> Title.');
    expect(item.querySelector('img')).toBeNull();
  });
});
