# Etapa de construcción (Usamos una imagen Maven más moderna)
FROM maven:3.9-eclipse-temurin-17 AS build
WORKDIR /app
COPY pom.xml .
COPY src ./src
RUN mvn clean package -DskipTests

# Etapa de ejecución (Usamos Eclipse Temurin Alpine, que es ligera y estable)
FROM eclipse-temurin:17-jdk-alpine
WORKDIR /app
COPY --from=build /app/target/*.jar app.jar
RUN mkdir -p /app/data
EXPOSE 8002
ENTRYPOINT ["java", "-jar", "app.jar"]