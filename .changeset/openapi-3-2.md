---
'@tupik/openapi': minor
---

`generateOpenApiDocument` writes OpenAPI 3.2 with `openapiVersion: '3.2.0'`. The default stays 3.1.0, and so does the type of
the default document.

The new `eventStream` option gives the schema of the events of a route that answers `text/event-stream`. In 3.2 each event is
described with `itemSchema`; in 3.1 the response says it is an event stream of text, where it used to say only that it
succeeds.
