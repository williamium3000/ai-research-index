// Prints the id table of a posts checkout, or the web id of an address.
// Usage: node ids.mjs [checkout of the posts branch, default: current directory]
//        node ids.mjs --url <address>
import { loadPosts } from './lib/posts.mjs';
import { webId } from './lib/ids.mjs';

const [first = '.', url] = process.argv.slice(2);
if (first === '--url') console.log(`web-${webId(url)}`);
else console.log(JSON.stringify(loadPosts(first, { remoteMedia: true }).ids, null, 1));
