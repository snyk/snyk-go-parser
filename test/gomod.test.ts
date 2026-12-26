import * as fs from 'fs';
import * as path from 'path';
import {
  parseGoModRelativeManifestReplaces,
  parseGoModVersionDirective,
} from '../lib';
import { MissingGoModVersionDirectiveError } from '../lib/errors';

const load = (filename: string) =>
  fs.readFileSync(`${__dirname}/fixtures/${filename}`, 'utf8');

describe('go mod suite', () => {
  it('parseGoModRelativeManifestReplaces should return all relative manifest files', async () => {
    const exampleGoMod = load(path.join('gomod', 'big', 'go.mod'));
    const relativeManifestFiles =
      parseGoModRelativeManifestReplaces(exampleGoMod);
    expect(relativeManifestFiles).toMatchSnapshot();
  });

  it.each([
    ['replace example.com/a\t=>\t../a', ['../a']],
    ['replace example.com/a  =>  ../a', ['../a']],
    ['replace example.com/a => "../a b"', ['../a b']],
    ['replace "example.com/a" => "../a"', ['../a']],
    ['replace (\n  example.com/a => ../a\n  example.com/b => ./b\n)', ['../a', './b']],
    ['// replace example.com/z => ../z\nrequire example.com/x v1.0.0', []],
    ['replace example.com/a v1.0.0 => ../a v1.0.0', ['../a']],
    ['replace (\n  example.com/a => ../a)\nreplace example.com/b => ../b', ['../a', '../b']],
    ['replace (example.com/a => ../a)', ['../a']],
  ])('parses relative replace directive %#', (body, expected) => {
    const mod = `module example.com/app\n\ngo 1.22\n\n${body}\n`;
    expect(parseGoModRelativeManifestReplaces(mod)).toEqual(expected);
  });

  it.each([
    {
      fixtureFolderName: 'big',
      expectedVersion: '1.12',
      strict: false,
      shouldFail: false,
    },
    {
      fixtureFolderName: 'semver-prefixed',
      expectedVersion: '1.15',
      strict: true,
      shouldFail: false,
    },
    {
      fixtureFolderName: 'simple',
      expectedVersion: undefined,
      strict: false,
      shouldFail: false,
    },
    {
      fixtureFolderName: 'empty',
      expectedVersion: undefined,
      strict: false,
      shouldFail: false,
    },
    {
      fixtureFolderName: 'empty',
      expectedVersion: undefined,
      strict: true,
      shouldFail: true,
    },
  ])(
    'should extract the version $expectedVersion when reading the go.mod file in folder "$fixtureFolderName"',
    ({ fixtureFolderName, expectedVersion, strict, shouldFail }) => {
      const exampleGoMod = load(
        path.join('gomod', fixtureFolderName, 'go.mod'),
      );

      if (shouldFail) {
        expect(() => parseGoModVersionDirective(exampleGoMod, strict)).toThrow(
          MissingGoModVersionDirectiveError,
        );
        return;
      }

      const actualVersion = parseGoModVersionDirective(exampleGoMod, strict);
      expect(actualVersion).toBe(expectedVersion);
    },
  );
});
