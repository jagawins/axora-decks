import { render, screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { ComparisonTable } from '@/components/blocks/ComparisonTable';
import type { ComparisonTablePayload } from '@/components/blocks/types';

describe('comparison table template formats', () => {
  it('renders legacy array rows without losing their label or values', () => {
    const payload = {
      headers: ['Before', 'Now'],
      rows: [['Quiet dedication was enough', 'Transparency is the new default', 'Visible']],
    } as unknown as ComparisonTablePayload;
    render(<ComparisonTable payload={payload} />);
    const row = screen.getByText('Quiet dedication was enough').closest('tr')!;
    expect(within(row).getAllByRole('cell').map(cell => cell.textContent)).toEqual([
      'Quiet dedication was enough', 'Transparency is the new default', 'Visible',
    ]);
  });

  it('keeps structured row labels and values', () => {
    render(<ComparisonTable payload={{ headers: ['Status'], rows: [{ label: 'Pilot', values: ['On Track'] }] }} />);
    const row = screen.getByText('Pilot').closest('tr')!;
    expect(within(row).getAllByRole('cell').map(cell => cell.textContent)).toEqual(['Pilot', 'On Track']);
  });
});