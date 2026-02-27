export class XmlGenerator {
  static generate(fileName: string, content: string): string {
    // Create a simple RBXMX structure
    // We will wrap the content in a Script or StringValue so it can be viewed in Studio
    
    const safeContent = this.escapeXml(content);
    // Escape CDATA end sequence ]]> by splitting it
    const cdataContent = content.replace(/]]>/g, ']]]]><![CDATA[>');
    
    return `<roblox xmlns:xmime="http://www.w3.org/2005/05/xmlmime" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance" xsi:noNamespaceSchemaLocation="http://www.roblox.com/roblox.xsd" version="4">
	<Meta name="ExplicitAutoJoints">true</Meta>
	<External>null</External>
	<External>nil</External>
	<Item class="Folder" referent="RBX0">
		<Properties>
			<string name="Name">${this.escapeXml(fileName)}_Dump</string>
		</Properties>
		<Item class="Script" referent="RBX1">
			<Properties>
				<string name="Name">Extracted_Content</string>
				<ProtectedString name="Source"><![CDATA[${cdataContent}]]></ProtectedString>
			</Properties>
		</Item>
        <Item class="StringValue" referent="RBX2">
            <Properties>
                <string name="Name">Raw_Content_Safe</string>
                <string name="Value">${safeContent}</string>
            </Properties>
        </Item>
	</Item>
</roblox>`;
  }

  private static escapeXml(unsafe: string): string {
    return unsafe.replace(/[<>&'"]/g, (c) => {
      switch (c) {
        case '<': return '&lt;';
        case '>': return '&gt;';
        case '&': return '&amp;';
        case '\'': return '&apos;';
        case '"': return '&quot;';
        default: return c;
      }
    });
  }
}
