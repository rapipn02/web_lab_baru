# Tahap 1: Build aplikasi Vite
FROM node:20-alpine AS builder
WORKDIR /app

# Copy dependency files
COPY package*.json ./

# Install dependensi
RUN npm ci

# Copy semua file project
COPY . .

# Build aplikasi React (membidik dist/ atau build/)
RUN npm run build

# Tahap 2: Menjalankan Nginx untuk menyajikan file statis
FROM nginx:alpine

# Copy nginx config khusus untuk SPA (Single Page Apps) agar rute React berjalan normal
COPY nginx.conf /etc/nginx/conf.d/default.conf

# Menyalin hasil build dari tahap 1 ke folder default nginx
COPY --from=builder /app/dist /usr/share/nginx/html

EXPOSE 80
CMD ["nginx", "-g", "daemon off;"]
