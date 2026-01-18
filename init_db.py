import mysql.connector

try:
    cnx = mysql.connector.connect(
        host='mysql.com',
        user='user',
        password='12',
        database='upload'
    )
    if cnx.is_connected():
        print("Successfully connected to the database")
        cursor = cnx.cursor()
        
        # Create user table
        cursor.execute("""
        CREATE TABLE IF NOT EXISTS lifelog_user (
            id INT AUTO_INCREMENT PRIMARY KEY,
            username VARCHAR(50) UNIQUE NOT NULL,
            password VARCHAR(255) NOT NULL,
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        )
        """)
        
        # Create data table
        cursor.execute("""
        CREATE TABLE IF NOT EXISTS lifelog_data (
            id INT AUTO_INCREMENT PRIMARY KEY,
            user_id INT NOT NULL,
            type VARCHAR(20) NOT NULL,
            timestamp BIGINT NOT NULL,
            isoDate DATE NOT NULL,
            details JSON,
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            FOREIGN KEY (user_id) REFERENCES lifelog_user(id)
        )
        """)
        
        print("Tables created successfully")
        cnx.commit()
        cursor.close()
        cnx.close()
except mysql.connector.Error as err:
    print(f"Error: {err}")
