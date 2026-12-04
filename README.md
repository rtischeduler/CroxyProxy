# CroxyProxy

Crawler ported from rtischeduler/DeepAI, pointed at https://croxyproxy.com.

Run the **pull-croxyproxy** workflow from the Actions tab. Results land in `CroxyProxy/`:

- `files/` saved text assets by host
- `index.tsv` every fetched url with status and type
- `urls.txt` every discovered url
- `endpoints.tsv` api-like path strings found in the source

## index.html

Enter a url and it is fetched through CroxyProxy over the DeepAI wisp proxy (Singuloxy sandstone + libcurl). Each fetch goes out through a different CroxyProxy data center server, picked from the live list on `/servers`, never the same one twice in a row. Flow: `GET /` for csrf, `POST /servers` for the server list, `POST /requests?fso=` with the server id, then the server's `__cpi.php` entry and `?__cpo=` proxied url. The probe-croxyproxy workflow checks this flow from GitHub Actions.
