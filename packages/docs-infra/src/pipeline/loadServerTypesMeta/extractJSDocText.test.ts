import { describe, it, expect } from 'vitest';
import { renderJSDocLinks } from './extractJSDocText';

describe('renderJSDocLinks', () => {
  it('leaves text without references verbatim', () => {
    expect(renderJSDocLinks('routes via one component')).toBe('routes via one component');
  });

  it('links a {@link} reference when the symbol is documented on the page', () => {
    const documented = new Set(['resolveChunkRender']);
    expect(renderJSDocLinks('routes via {@link resolveChunkRender}', documented)).toBe(
      'routes via [`resolveChunkRender`](#resolvechunkrender)',
    );
  });

  it('renders a {@link} reference as a code span when the symbol is not documented', () => {
    // `buildChunkRenderInputs` is an internal helper with no heading on the page,
    // so linking it would produce a dangling `#anchor`.
    const documented = new Set(['resolveChunkRender']);
    expect(renderJSDocLinks('evaluates {@link buildChunkRenderInputs}', documented)).toBe(
      'evaluates `buildChunkRenderInputs`',
    );
  });

  it('mixes linked and code-span references within one description', () => {
    const documented = new Set(['resolveChunkRender']);
    expect(
      renderJSDocLinks('{@link resolveChunkRender} wraps {@link CodeHighlighterChunk}', documented),
    ).toBe('[`resolveChunkRender`](#resolvechunkrender) wraps `CodeHighlighterChunk`');
  });

  it('links every reference when no documented-name set is provided (legacy behavior)', () => {
    expect(renderJSDocLinks('{@link AnySymbol}')).toBe('[`AnySymbol`](#anysymbol)');
  });

  it('renders a member reference as a code span', () => {
    expect(renderJSDocLinks('forwarded to {@link LoadFileOptions.urlPrefix}.')).toBe(
      'forwarded to `LoadFileOptions.urlPrefix`.',
    );
  });

  it('renders a labelled reference as its label', () => {
    expect(
      renderJSDocLinks('see {@link useStream | the stream hook} and {@link useCode the code hook}'),
    ).toBe('see the stream hook and the code hook');
  });

  it('leaves a URL reference for the @see formatter', () => {
    expect(renderJSDocLinks('{@link http://external.example/path|External Docs}')).toBe(
      '{@link http://external.example/path|External Docs}',
    );
  });
});
