FROM eclipse-temurin:25-jdk AS build
WORKDIR /app
COPY . .
# Render may use the repo root as the build context (where mvnw lives in backend/)
# or the backend/ folder itself. Support both so the Maven step always finds mvnw.
RUN if [ ! -f mvnw ] && [ -f backend/mvnw ]; then cp -a backend/. .; fi && chmod +x mvnw && ./mvnw -q clean package -DskipTests

FROM eclipse-temurin:25-jre
WORKDIR /app
COPY --from=build /app/target/jfcm-portal-backend-0.0.1-SNAPSHOT.jar app.jar
EXPOSE 8000
ENTRYPOINT ["java", "-jar", "/app/app.jar"]
