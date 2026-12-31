# One image with the website and the API: the server serves both, on one address.
# See DEPLOY.md. Nothing secret goes in here: settings come from the host's environment variables.

FROM node:24-alpine AS website
WORKDIR /site
COPY root-cause-engine/package.json root-cause-engine/package-lock.json ./
RUN npm ci
COPY root-cause-engine/ ./
# "false" builds the demo-only site (see src/lib/features.ts). SIGNUP_ENABLED below must match.
ARG VITE_SIGNUP_ENABLED=false
ENV VITE_SIGNUP_ENABLED=$VITE_SIGNUP_ENABLED
RUN npm run build

FROM maven:3.9-eclipse-temurin-21 AS server
WORKDIR /server
COPY server/pom.xml ./
RUN mvn -q -B dependency:go-offline
COPY server/src ./src
# The tests need a database; they run before every commit (run-tests.ps1).
RUN mvn -q -B package -DskipTests && cp target/*.jar app.jar \
  && java -Djarmode=tools -jar app.jar extract --destination app

FROM eclipse-temurin:21-jre-alpine
WORKDIR /app
RUN adduser -S -H app
COPY --from=server /server/app ./
# Start once without a database and save the loaded classes, so the real start is much quicker on a
# small server. The settings on this line are placeholders for the build only.
RUN DB_USERNAME=x DB_PASSWORD=x JWT_SECRET=only-for-this-build-step-not-a-real-secret ALERT_SECRET=only-for-this-build-step \
  java -XX:ArchiveClassesAtExit=app.jsa -XX:+UseSerialGC -Dspring.context.exit=onRefresh \
  -Dspring.flyway.enabled=false -Dspring.jpa.hibernate.ddl-auto=none \
  -Dspring.jpa.properties.hibernate.boot.allow_jdbc_metadata_access=false \
  -Dspring.jpa.database-platform=org.hibernate.dialect.PostgreSQLDialect \
  -jar app.jar && test -f app.jsa
COPY --from=website /site/dist ./website
COPY deploy/start.sh ./
ENV WEBSITE_DIR=/app/website SIGNUP_ENABLED=false
USER app
EXPOSE 8080
CMD ["sh", "start.sh"]
