const upstream='https://dbd-tournament-sync.tithireborn.workers.dev';
export default {async fetch(request){const url=new URL(request.url);return fetch(new Request(new URL(url.pathname+url.search,upstream),request));}};
