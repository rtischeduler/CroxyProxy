# CroxyProxy

Crawler ported from rtischeduler/DeepAI, pointed at https://croxyproxy.com.

Run the **pull-croxyproxy** workflow from the Actions tab. Results land in `CroxyProxy/`:

- `files/` saved text assets by host
- `index.tsv` every fetched url with status and type
- `urls.txt` every discovered url
- `endpoints.tsv` api-like path strings found in the source
