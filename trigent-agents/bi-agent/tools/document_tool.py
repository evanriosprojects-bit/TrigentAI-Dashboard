"""
Document Analysis Tool for BI Agent
Handles CSV, Excel, PDF, and Word document processing
"""

import os
from pathlib import Path
from typing import Dict, Any, List, Optional
import json

from google.genai import types


class DocumentTool:
    """
    Tool for analyzing and extracting data from various document formats.
    
    Supported formats:
    - CSV (.csv)
    - Excel (.xlsx, .xls)
    - PDF (.pdf)
    - Word (.docx)
    - Text (.txt)
    - JSON (.json)
    """
    
    def __init__(self):
        self.supported_formats = ['.csv', '.xlsx', '.xls', '.pdf', '.docx', '.txt', '.json']
        self.max_file_size_mb = 50
    
    def get_declarations(self) -> List[types.FunctionDeclaration]:
        """Return function declarations for this tool."""
        return [
            types.FunctionDeclaration(
                name="analyze_document",
                description="Analyze a document file (CSV, Excel, PDF, Word) and extract data, statistics, and insights",
                parameters=types.Schema(
                    type=types.Type.OBJECT,
                    properties={
                        "file_path": types.Schema(
                            type=types.Type.STRING,
                            description="Path to the document file to analyze"
                        ),
                        "analysis_type": types.Schema(
                            type=types.Type.STRING,
                            enum=["summary", "statistics", "full", "schema"],
                            description="Type of analysis to perform"
                        ),
                    },
                    required=["file_path"]
                )
            ),
            types.FunctionDeclaration(
                name="extract_data",
                description="Extract structured data from a document file",
                parameters=types.Schema(
                    type=types.Type.OBJECT,
                    properties={
                        "file_path": types.Schema(
                            type=types.Type.STRING,
                            description="Path to the document file"
                        ),
                        "columns": types.Schema(
                            type=types.Type.ARRAY,
                            items=types.Schema(type=types.Type.STRING),
                            description="Specific columns to extract (for tabular data)"
                        ),
                        "limit": types.Schema(
                            type=types.Type.INTEGER,
                            description="Maximum number of rows to extract"
                        ),
                    },
                    required=["file_path"]
                )
            ),
            types.FunctionDeclaration(
                name="get_document_schema",
                description="Get the schema/structure of a document (columns, data types, etc.)",
                parameters=types.Schema(
                    type=types.Type.OBJECT,
                    properties={
                        "file_path": types.Schema(
                            type=types.Type.STRING,
                            description="Path to the document file"
                        ),
                    },
                    required=["file_path"]
                )
            ),
        ]
    
    def has_function(self, name: str) -> bool:
        """Check if this tool has a function with the given name."""
        return name in ["analyze_document", "extract_data", "get_document_schema"]
    
    async def execute(self, function_name: str, args: Dict[str, Any]) -> Dict[str, Any]:
        """Execute a tool function."""
        if function_name == "analyze_document":
            return await self.analyze_document(**args)
        elif function_name == "extract_data":
            return await self.extract_data(**args)
        elif function_name == "get_document_schema":
            return await self.get_document_schema(**args)
        else:
            return {"error": f"Unknown function: {function_name}"}
    
    async def process_file(self, file_path: str) -> Optional[str]:
        """Process a file and return its content as text."""
        path = Path(file_path)
        
        if not path.exists():
            return None
        
        suffix = path.suffix.lower()
        
        if suffix == '.csv':
            return await self._process_csv(path)
        elif suffix in ['.xlsx', '.xls']:
            return await self._process_excel(path)
        elif suffix == '.pdf':
            return await self._process_pdf(path)
        elif suffix == '.docx':
            return await self._process_docx(path)
        elif suffix == '.txt':
            return await self._process_text(path)
        elif suffix == '.json':
            return await self._process_json(path)
        else:
            return None
    
    async def analyze_document(
        self,
        file_path: str,
        analysis_type: str = "summary"
    ) -> Dict[str, Any]:
        """
        Analyze a document and return insights.
        
        Args:
            file_path: Path to the document
            analysis_type: Type of analysis (summary, statistics, full, schema)
            
        Returns:
            Analysis results
        """
        path = Path(file_path)
        
        if not path.exists():
            return {"error": f"File not found: {file_path}"}
        
        # Check file size
        size_mb = path.stat().st_size / (1024 * 1024)
        if size_mb > self.max_file_size_mb:
            return {"error": f"File too large: {size_mb:.1f}MB (max: {self.max_file_size_mb}MB)"}
        
        suffix = path.suffix.lower()
        
        try:
            if suffix == '.csv':
                return await self._analyze_csv(path, analysis_type)
            elif suffix in ['.xlsx', '.xls']:
                return await self._analyze_excel(path, analysis_type)
            elif suffix == '.pdf':
                return await self._analyze_pdf(path, analysis_type)
            elif suffix == '.docx':
                return await self._analyze_docx(path, analysis_type)
            elif suffix == '.json':
                return await self._analyze_json(path, analysis_type)
            else:
                return {"error": f"Unsupported file format: {suffix}"}
        except Exception as e:
            return {"error": str(e)}
    
    async def extract_data(
        self,
        file_path: str,
        columns: Optional[List[str]] = None,
        limit: int = 1000
    ) -> Dict[str, Any]:
        """Extract data from a file."""
        path = Path(file_path)
        
        if not path.exists():
            return {"error": f"File not found: {file_path}"}
        
        suffix = path.suffix.lower()
        
        try:
            if suffix == '.csv':
                return await self._extract_csv(path, columns, limit)
            elif suffix in ['.xlsx', '.xls']:
                return await self._extract_excel(path, columns, limit)
            elif suffix == '.json':
                return await self._extract_json(path, limit)
            else:
                return {"error": f"Cannot extract structured data from {suffix} files"}
        except Exception as e:
            return {"error": str(e)}
    
    async def get_document_schema(self, file_path: str) -> Dict[str, Any]:
        """Get document schema."""
        return await self.analyze_document(file_path, "schema")
    
    # =========================================
    # CSV Processing
    # =========================================
    
    async def _process_csv(self, path: Path) -> str:
        """Process CSV file."""
        import pandas as pd
        df = pd.read_csv(path)
        return f"CSV Data ({len(df)} rows, {len(df.columns)} columns):\n{df.head(20).to_string()}"
    
    async def _analyze_csv(self, path: Path, analysis_type: str) -> Dict[str, Any]:
        """Analyze CSV file."""
        import pandas as pd
        df = pd.read_csv(path)
        
        result = {
            "file_name": path.name,
            "file_type": "CSV",
            "rows": len(df),
            "columns": len(df.columns),
            "column_names": df.columns.tolist(),
        }
        
        if analysis_type in ["statistics", "full"]:
            # Numeric statistics
            numeric_cols = df.select_dtypes(include=['number']).columns
            if len(numeric_cols) > 0:
                result["numeric_statistics"] = df[numeric_cols].describe().to_dict()
            
            # Data types
            result["data_types"] = df.dtypes.astype(str).to_dict()
            
            # Missing values
            result["missing_values"] = df.isnull().sum().to_dict()
        
        if analysis_type == "full":
            # Sample data
            result["sample_data"] = df.head(10).to_dict(orient="records")
        
        if analysis_type == "schema":
            result["schema"] = {
                col: {
                    "type": str(df[col].dtype),
                    "non_null_count": int(df[col].count()),
                    "unique_values": int(df[col].nunique()),
                }
                for col in df.columns
            }
        
        return {"data": result}
    
    async def _extract_csv(
        self,
        path: Path,
        columns: Optional[List[str]],
        limit: int
    ) -> Dict[str, Any]:
        """Extract data from CSV."""
        import pandas as pd
        df = pd.read_csv(path)
        
        if columns:
            df = df[columns]
        
        df = df.head(limit)
        
        return {
            "data": df.to_dict(orient="records"),
            "columns": df.columns.tolist(),
            "row_count": len(df)
        }
    
    # =========================================
    # Excel Processing
    # =========================================
    
    async def _process_excel(self, path: Path) -> str:
        """Process Excel file."""
        import pandas as pd
        df = pd.read_excel(path)
        return f"Excel Data ({len(df)} rows, {len(df.columns)} columns):\n{df.head(20).to_string()}"
    
    async def _analyze_excel(self, path: Path, analysis_type: str) -> Dict[str, Any]:
        """Analyze Excel file."""
        import pandas as pd
        
        # Read all sheets
        xl = pd.ExcelFile(path)
        sheets = xl.sheet_names
        
        result = {
            "file_name": path.name,
            "file_type": "Excel",
            "sheets": sheets,
            "sheet_details": {}
        }
        
        for sheet in sheets:
            df = pd.read_excel(path, sheet_name=sheet)
            result["sheet_details"][sheet] = {
                "rows": len(df),
                "columns": len(df.columns),
                "column_names": df.columns.tolist(),
            }
            
            if analysis_type in ["statistics", "full"]:
                numeric_cols = df.select_dtypes(include=['number']).columns
                if len(numeric_cols) > 0:
                    result["sheet_details"][sheet]["statistics"] = df[numeric_cols].describe().to_dict()
        
        return {"data": result}
    
    async def _extract_excel(
        self,
        path: Path,
        columns: Optional[List[str]],
        limit: int
    ) -> Dict[str, Any]:
        """Extract data from Excel."""
        import pandas as pd
        df = pd.read_excel(path)
        
        if columns:
            df = df[columns]
        
        df = df.head(limit)
        
        return {
            "data": df.to_dict(orient="records"),
            "columns": df.columns.tolist(),
            "row_count": len(df)
        }
    
    # =========================================
    # PDF Processing
    # =========================================
    
    async def _process_pdf(self, path: Path) -> str:
        """Process PDF file."""
        try:
            import PyPDF2
            
            with open(path, 'rb') as f:
                reader = PyPDF2.PdfReader(f)
                text = ""
                for page in reader.pages[:10]:  # Limit to first 10 pages
                    text += page.extract_text() + "\n"
            
            return f"PDF Content ({len(reader.pages)} pages):\n{text[:5000]}"
        except Exception as e:
            return f"Error reading PDF: {e}"
    
    async def _analyze_pdf(self, path: Path, analysis_type: str) -> Dict[str, Any]:
        """Analyze PDF file."""
        try:
            import PyPDF2
            
            with open(path, 'rb') as f:
                reader = PyPDF2.PdfReader(f)
                
                result = {
                    "file_name": path.name,
                    "file_type": "PDF",
                    "page_count": len(reader.pages),
                    "metadata": dict(reader.metadata) if reader.metadata else {},
                }
                
                if analysis_type in ["full", "summary"]:
                    # Extract text from all pages
                    text = ""
                    for page in reader.pages:
                        text += page.extract_text() + "\n"
                    
                    result["word_count"] = len(text.split())
                    result["character_count"] = len(text)
                    
                    if analysis_type == "full":
                        result["text_preview"] = text[:2000]
                
                return {"data": result}
        except Exception as e:
            return {"error": str(e)}
    
    # =========================================
    # Word Document Processing
    # =========================================
    
    async def _process_docx(self, path: Path) -> str:
        """Process Word document."""
        try:
            from docx import Document
            
            doc = Document(path)
            text = "\n".join([para.text for para in doc.paragraphs])
            
            return f"Word Document Content:\n{text[:5000]}"
        except Exception as e:
            return f"Error reading Word document: {e}"
    
    async def _analyze_docx(self, path: Path, analysis_type: str) -> Dict[str, Any]:
        """Analyze Word document."""
        try:
            from docx import Document
            
            doc = Document(path)
            
            paragraphs = [para.text for para in doc.paragraphs if para.text.strip()]
            text = "\n".join(paragraphs)
            
            result = {
                "file_name": path.name,
                "file_type": "Word Document",
                "paragraph_count": len(paragraphs),
                "word_count": len(text.split()),
                "character_count": len(text),
            }
            
            if analysis_type == "full":
                result["text_preview"] = text[:2000]
            
            return {"data": result}
        except Exception as e:
            return {"error": str(e)}
    
    # =========================================
    # Text and JSON Processing
    # =========================================
    
    async def _process_text(self, path: Path) -> str:
        """Process text file."""
        with open(path, 'r', encoding='utf-8') as f:
            content = f.read()
        return f"Text File Content:\n{content[:5000]}"
    
    async def _process_json(self, path: Path) -> str:
        """Process JSON file."""
        with open(path, 'r', encoding='utf-8') as f:
            data = json.load(f)
        return f"JSON Data:\n{json.dumps(data, indent=2)[:5000]}"
    
    async def _analyze_json(self, path: Path, analysis_type: str) -> Dict[str, Any]:
        """Analyze JSON file."""
        with open(path, 'r', encoding='utf-8') as f:
            data = json.load(f)
        
        result = {
            "file_name": path.name,
            "file_type": "JSON",
            "structure": self._describe_json_structure(data),
        }
        
        if isinstance(data, list):
            result["record_count"] = len(data)
            if len(data) > 0 and isinstance(data[0], dict):
                result["fields"] = list(data[0].keys())
        
        if analysis_type == "full":
            result["preview"] = data if len(str(data)) < 2000 else str(data)[:2000]
        
        return {"data": result}
    
    async def _extract_json(self, path: Path, limit: int) -> Dict[str, Any]:
        """Extract data from JSON."""
        with open(path, 'r', encoding='utf-8') as f:
            data = json.load(f)
        
        if isinstance(data, list):
            return {
                "data": data[:limit],
                "total_records": len(data),
                "extracted_records": min(limit, len(data))
            }
        else:
            return {"data": data}
    
    def _describe_json_structure(self, data: Any, depth: int = 0) -> str:
        """Describe JSON structure."""
        if depth > 3:
            return "..."
        
        if isinstance(data, dict):
            return f"object with {len(data)} keys: {list(data.keys())[:5]}"
        elif isinstance(data, list):
            if len(data) == 0:
                return "empty array"
            return f"array with {len(data)} items of type: {self._describe_json_structure(data[0], depth + 1)}"
        else:
            return type(data).__name__
