# A BlueOS extension: one static page, served by the web server of BusyBox. About 2 MB.
FROM busybox:1.37-musl

COPY www /www

LABEL org.opencontainers.image.source="https://github.com/zbl1998-sdjn/rov-fiber-tether-tools"
LABEL org.opencontainers.image.licenses="MIT"
LABEL version="1.0.0"
LABEL permissions='{\
  "ExposedPorts": {"8080/tcp": {}},\
  "HostConfig": {"PortBindings": {"8080/tcp": [{"HostPort": ""}]}}\
}'
LABEL authors='[{"name": "OPTYRON", "email": "sales@fiberopticlinks.com"}]'
LABEL company='{\
  "about": "Supplier of fiber optic spools and transceivers for inspection robots. For civilian use.",\
  "name": "OPTYRON",\
  "email": "sales@fiberopticlinks.com"\
}'
LABEL readme="https://raw.githubusercontent.com/zbl1998-sdjn/rov-fiber-tether-tools/main/blueos/README.md"
LABEL links='{\
  "website": "https://www.fiberopticlinks.com/tools/",\
  "github": "https://github.com/zbl1998-sdjn/rov-fiber-tether-tools",\
  "support": "https://github.com/zbl1998-sdjn/rov-fiber-tether-tools/issues"\
}'
LABEL type="tool"
LABEL tags='["tether", "battery", "planning", "fiber-optics"]'
LABEL requirements="core >= 1.1"

USER 65534:65534
EXPOSE 8080
# There is nothing to save, so there is nothing to wait for when it stops.
STOPSIGNAL SIGKILL
CMD ["httpd", "-f", "-p", "8080", "-h", "/www"]
