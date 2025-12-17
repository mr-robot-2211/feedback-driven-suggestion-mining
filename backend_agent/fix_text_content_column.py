#!/usr/bin/env python
"""
Quick fix script to add text_content column to memory_entries table.
Run this from the backend_agent directory.
"""
import os
import sys
import django

# Setup Django
sys.path.insert(0, os.path.dirname(__file__))
os.environ.setdefault('DJANGO_SETTINGS_MODULE', 'backend_agent.settings')
django.setup()

from django.db import connection

def add_column():
    """Add text_content column if it doesn't exist"""
    try:
        with connection.cursor() as cursor:
            # Check if column exists
            cursor.execute("PRAGMA table_info(memory_entries)")
            columns = [row[1] for row in cursor.fetchall()]
            
            print(f"Current columns: {columns}")
            
            if 'text_content' not in columns:
                # Add the column
                cursor.execute(
                    "ALTER TABLE memory_entries ADD COLUMN text_content TEXT DEFAULT ''"
                )
                print("✅ Successfully added text_content column!")
            else:
                print("✅ text_content column already exists!")
            
            # Verify
            cursor.execute("PRAGMA table_info(memory_entries)")
            columns_after = [row[1] for row in cursor.fetchall()]
            print(f"Columns after fix: {columns_after}")
            
    except Exception as e:
        print(f"❌ Error: {e}")
        return False
    
    return True

if __name__ == '__main__':
    success = add_column()
    sys.exit(0 if success else 1)

