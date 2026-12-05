# Jeden obraz: Spring Boot serwuje /api/**, /data/**, /photos/** i zbudowany frontend (SPEC R22).
# Budowanie lokalnie: docker build -t rozswietl-zory .   W chmurze: az acr build (docs/AZURE.md, krok 7).
# Testy backendu (Testcontainers) nie działają w budowie obrazu: uruchamia je scripts/verify.sh przed buildem.

# 1. Frontend: testy jednostkowe i build
FROM node:22-alpine AS frontend
WORKDIR /app/frontend
COPY frontend/package.json frontend/package-lock.json ./
RUN npm ci
COPY contracts /app/contracts
COPY frontend ./
RUN npx vitest run && npm run build

# 2. Backend: jar z frontendem w classpath:/static
FROM eclipse-temurin:25-jdk AS backend
WORKDIR /app/backend
COPY backend/gradlew backend/settings.gradle backend/build.gradle ./
COPY backend/gradle ./gradle
# Ponawianie: Maven Central chwilowo odpowiada 429 (limit dla współdzielonych IP runnerów GitHuba).
RUN for attempt in 1 2 3 4; do \
      ./gradlew --no-daemon dependencies -q > /dev/null && exit 0; \
      echo "Pobieranie zależności nieudane (próba $attempt), ponawiam za $((attempt * 30)) s"; sleep $((attempt * 30)); \
    done; exit 1
COPY backend/src ./src
COPY --from=frontend /app/frontend/dist ./src/main/resources/static
RUN ./gradlew --no-daemon bootJar -q && cp build/libs/*-SNAPSHOT.jar /app/app.jar

# 3. Runtime
FROM eclipse-temurin:25-jre
WORKDIR /app
RUN useradd --system --uid 1001 app
COPY --from=backend /app/app.jar ./app.jar
USER app
ENV PORT=8080
EXPOSE 8080
# --enable-native-access: biblioteka H3 (anty-teleport) ładuje kod natywny; bez flagi JDK 25 ostrzega przy starcie.
ENTRYPOINT ["java", "-XX:MaxRAMPercentage=75", "--enable-native-access=ALL-UNNAMED", "-jar", "/app/app.jar"]
