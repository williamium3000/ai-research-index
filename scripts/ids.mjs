// Prints the id table of a posts checkout, or the web id of an address.
// Usage: npm run -s ids -- <posts branch directory>
//        npm run -s ids -- --url <address>
import { loadPosts } from './lib/posts.mjs';
import { webId } from './lib/ids.mjs';

const [first = '.posts', url] = process.argv.slice(2);
if (first === '--url') console.log(`web-${webId(url)}`);
else console.log(JSON.stringify(loadPosts(first, { remoteMedia: true }).ids, null, 1));
