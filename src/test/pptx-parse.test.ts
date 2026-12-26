import { describe, expect, it } from 'vitest';
import {
  decodeXmlText,
  orderedSlidePaths,
  parsePptx,
  parseSlideXml,
  PptxParseError,
  type PptxArchive,
} from '../../supabase/functions/parse-pptx/parse';

const shape = (placeholder: string, paragraphs: string) =>
  `<p:sp><p:nvSpPr><p:nvPr>${placeholder}</p:nvPr></p:nvSpPr><p:txBody>${paragraphs}</p:txBody></p:sp>`;
const para = (...runs: string[]) => `<a:p><a:pPr lvl="0"/>${runs.map((r) => `<a:r><a:rPr b="1"/><a:t>${r}</a:t></a:r>`).join('')}</a:p>`;
const slide = (...shapes: string[]) => `<p:sld><p:cSld><p:spTree>${shapes.join('')}</p:spTree></p:cSld></p:sld>`;

const archive = (files: Record<string, string>): PptxArchive => ({
  paths: Object.keys(files),
  read: async (path) => files[path] ?? null,
});

const rels = (targets: Record<string, string>) =>
  `<Relationships>${Object.entries(targets)
    .map(([id, target]) => `<Relationship Id="${id}" Type="slide" Target="${target}"/>`)
    .join('')}</Relationships>`;

describe('PowerPoint import parsing', () => {
  it('keeps a formatted paragraph as one bullet and decodes special characters', () => {
    const parsed = parseSlideXml(
      slide(
        shape('<p:ph type="title"/>', para('Revenue &amp; margin')),
        shape('<p:ph idx="1"/>', para('Gross margin held at ', '61%') + para('R&amp;D spend &lt;5% over plan') + '<a:p/>'),
      ),
    );
    expect(parsed.title).toBe('Revenue & margin');
    expect(parsed.body).toEqual(['Gross margin held at 61%', 'R&D spend <5% over plan']);
    expect(decodeXmlText('&#x2014;&#233;')).toBe('—é');
  });

  it('uses the title placeholder even when it is not the first shape, and ignores slide numbers and footers', () => {
    const parsed = parseSlideXml(
      slide(
        shape('<p:ph type="sldNum"/>', para('7')),
        shape('', para('A text box drawn before the title')),
        shape('<p:ph type="title"/>', para('Why this matters')),
        shape('<p:ph type="ftr"/>', para('Confidential')),
      ),
    );
    expect(parsed.title).toBe('Why this matters');
    expect(parsed.body).toEqual(['A text box drawn before the title']);
  });

  it('follows the presentation order rather than slide file numbers', async () => {
    const files = {
      'ppt/presentation.xml': '<p:sldIdLst><p:sldId id="256" r:id="rId2"/><p:sldId id="257" r:id="rId1"/></p:sldIdLst>',
      'ppt/_rels/presentation.xml.rels': rels({ rId1: 'slides/slide1.xml', rId2: 'slides/slide2.xml' }),
      'ppt/slides/slide1.xml': slide(shape('<p:ph type="title"/>', para('Second in the show')), shape('', para('a') + para('b'))),
      'ppt/slides/slide2.xml': slide(shape('<p:ph type="ctrTitle"/>', para('First in the show'))),
      'ppt/slides/_rels/slide1.xml.rels': '<Relationships/>',
    };
    expect(await orderedSlidePaths(archive(files))).toEqual(['ppt/slides/slide2.xml', 'ppt/slides/slide1.xml']);
    const deck = await parsePptx(archive(files), 'my_board-update.pptx');
    expect(deck.title).toBe('my board update');
    expect(deck.slides.map((s) => s.title)).toEqual(['First in the show', 'Second in the show']);
  });

  it('produces editor-ready blocks grouped per slide, with tables kept as tables', async () => {
    const table =
      '<p:graphicFrame><a:tbl>' +
      '<a:tr><a:tc><a:txBody>' + para('Region') + '</a:txBody></a:tc><a:tc><a:txBody>' + para('Growth') + '</a:txBody></a:tc></a:tr>' +
      '<a:tr><a:tc><a:txBody>' + para('North') + '</a:txBody></a:tc><a:tc><a:txBody>' + para('14%') + '</a:txBody></a:tc></a:tr>' +
      '</a:tbl></p:graphicFrame>';
    const deck = await parsePptx(
      archive({
        'ppt/slides/slide1.xml': slide(shape('<p:ph type="ctrTitle"/>', para('Q3 Review')), shape('<p:ph type="subTitle"/>', para('Board pack'))),
        'ppt/slides/slide2.xml': slide(shape('<p:ph type="title"/>', para('Highlights')), shape('', para('One') + para('Two') + para('Three'))),
        'ppt/slides/slide3.xml': slide(),
        'ppt/slides/slide4.xml': slide(shape('<p:ph type="title"/>', para('Regional results'))) .replace('</p:spTree>', table + '</p:spTree>'),
        'docProps/core.xml': '<cp:coreProperties><dc:title>Q3 Operations &amp; Review</dc:title></cp:coreProperties>',
      }),
      'ignored.pptx',
    );

    expect(deck.title).toBe('Q3 Operations & Review');
    expect(deck.slideCount).toBe(3);
    expect(deck.skippedSlides).toBe(1);
    expect(deck.slides[0].blocks).toEqual([
      { type: 'hero_header', content: { heading: 'Q3 Review', subheading: 'Board pack', sectionIndex: 0 } },
    ]);
    expect(deck.slides[1].blocks).toEqual([
      { type: 'heading', content: { level: 2, text: 'Highlights', sectionIndex: 1 } },
      { type: 'list', content: { items: ['One', 'Two', 'Three'], ordered: false, sectionIndex: 1 } },
    ]);
    expect(deck.slides[2].blocks).toEqual([
      { type: 'heading', content: { level: 2, text: 'Regional results', sectionIndex: 2 } },
      { type: 'table', content: { headers: ['Region', 'Growth'], rows: [['North', '14%']], sectionIndex: 2 } },
    ]);
  });

  it('rejects a file with no slides or no text instead of importing an empty deck', async () => {
    await expect(parsePptx(archive({ 'word/document.xml': '<w:document/>' }), 'x.pptx')).rejects.toBeInstanceOf(PptxParseError);
    await expect(parsePptx(archive({ 'ppt/slides/slide1.xml': slide() }), 'x.pptx')).rejects.toBeInstanceOf(PptxParseError);
  });
});
